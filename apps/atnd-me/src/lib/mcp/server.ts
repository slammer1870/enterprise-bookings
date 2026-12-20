import { McpServer } from '@modelcontextprotocol/server'
import { z } from 'zod'

import type { McpAuthContext } from '@/lib/mcp/auth'
import { capMcpResult, writeMcpAudit } from '@/lib/mcp/audit'
import { consumeMcpRateLimit } from '@/lib/mcp/rate-limit'
import { MCP_TOOL_HANDLERS } from '@/lib/mcp/tools'

function textResult(value: unknown) {
  const capped = capMcpResult(value)
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(capped.value) }],
    structuredContent: capped.value as Record<string, unknown>,
    size: capped.size,
  }
}

async function runTool<T>(
  ctx: McpAuthContext,
  tool: string,
  fn: () => Promise<T>,
) {
  const key = `${ctx.userId}:${ctx.tenantId}`
  if (!consumeMcpRateLimit(key)) {
    await writeMcpAudit({
      payload: ctx.payload,
      tool,
      userId: ctx.userId,
      tenantId: ctx.tenantId,
      resultSize: 0,
      ok: false,
    })
    return {
      content: [{ type: 'text' as const, text: JSON.stringify({ error: 'Rate limit exceeded' }) }],
      isError: true,
    }
  }
  try {
    const value = await fn()
    const result = textResult(value)
    await writeMcpAudit({
      payload: ctx.payload,
      tool,
      userId: ctx.userId,
      tenantId: ctx.tenantId,
      resultSize: result.size,
      ok: true,
    })
    return { content: result.content, structuredContent: result.structuredContent }
  } catch (error) {
    await writeMcpAudit({
      payload: ctx.payload,
      tool,
      userId: ctx.userId,
      tenantId: ctx.tenantId,
      resultSize: 0,
      ok: false,
    })
    const message = error instanceof Error ? error.message : 'Tool failed'
    return {
      content: [{ type: 'text' as const, text: JSON.stringify({ error: message }) }],
      isError: true,
    }
  }
}

export function createAtndMcpServer(ctx: McpAuthContext): McpServer {
  const server = new McpServer({
    name: 'atnd-me',
    version: '1.0.0',
  })

  server.registerTool(
    'get_studio',
    {
      title: 'Get studio',
      description: 'Return the pinned studio name, timezone, locations, and public URL.',
      inputSchema: z.object({}),
    },
    async () => runTool(ctx, 'get_studio', () => MCP_TOOL_HANDLERS.get_studio(ctx)),
  )

  server.registerTool(
    'list_classes',
    {
      title: 'List classes',
      description:
        'List classes in a date range with capacity, booked counts, remaining places, and occupancy. Admins also receive attributed revenueCents. Dates are YYYY-MM-DD in the studio timezone. Defaults to today. Use page to walk results.',
      inputSchema: z.object({
        dateFrom: z.string().optional(),
        dateTo: z.string().optional(),
        branchId: z.number().optional(),
        limit: z.number().optional(),
        page: z.number().optional(),
      }),
    },
    async (input) => runTool(ctx, 'list_classes', () => MCP_TOOL_HANDLERS.list_classes(ctx, input)),
  )

  server.registerTool(
    'get_class',
    {
      title: 'Get class',
      description:
        'Return one class with capacity, booked counts, occupancy, and payment mix. Admins also receive attributed revenueCents.',
      inputSchema: z.object({ classId: z.number() }),
    },
    async (input) => runTool(ctx, 'get_class', () => MCP_TOOL_HANDLERS.get_class(ctx, input)),
  )

  server.registerTool(
    'list_bookings',
    {
      title: 'List bookings',
      description:
        'List bookings for a class, member, status, payment method, or date range. Includes createdAt, member id, paymentMethod, and isDropIn so conversion and mix questions can be computed. Use page to walk results.',
      inputSchema: z.object({
        classId: z.number().optional(),
        dateFrom: z.string().optional(),
        dateTo: z.string().optional(),
        memberId: z.number().optional(),
        status: z.enum(['pending', 'confirmed', 'cancelled', 'waiting']).optional(),
        paymentMethod: z.enum(['stripe', 'class_pass', 'subscription', 'course_enrollment']).optional(),
        dropInOnly: z.boolean().optional(),
        limit: z.number().optional(),
        page: z.number().optional(),
      }),
    },
    async (input) =>
      runTool(ctx, 'list_bookings', () => MCP_TOOL_HANDLERS.list_bookings(ctx, input)),
  )

  server.registerTool(
    'find_member',
    {
      title: 'Find member',
      description:
        'Search members of the pinned studio. Emergency contacts are never returned. Email is included only when includeContact is true and the caller is an admin.',
      inputSchema: z.object({
        query: z.string(),
        includeContact: z.boolean().optional(),
        limit: z.number().optional(),
      }),
    },
    async (input) => runTool(ctx, 'find_member', () => MCP_TOOL_HANDLERS.find_member(ctx, input)),
  )

  server.registerTool(
    'get_member',
    {
      title: 'Get member',
      description:
        'Return memberships with start and end dates, passes with remaining credits and expiry, and upcoming bookings for one member.',
      inputSchema: z.object({
        memberId: z.number(),
        includeContact: z.boolean().optional(),
      }),
    },
    async (input) => runTool(ctx, 'get_member', () => MCP_TOOL_HANDLERS.get_member(ctx, input)),
  )

  server.registerTool(
    'list_memberships',
    {
      title: 'List memberships',
      description:
        'List studio memberships with member id, plan, status, startDate, endDate, and createdAt. Denied for location managers. Use page to walk results.',
      inputSchema: z.object({
        status: z
          .enum(['incomplete', 'incomplete_expired', 'trialing', 'active', 'past_due', 'canceled', 'unpaid', 'paused'])
          .optional(),
        memberId: z.number().optional(),
        limit: z.number().optional(),
        page: z.number().optional(),
      }),
    },
    async (input) =>
      runTool(ctx, 'list_memberships', () => MCP_TOOL_HANDLERS.list_memberships(ctx, input)),
  )

  server.registerTool(
    'list_class_passes',
    {
      title: 'List class passes',
      description:
        'List class passes with remaining credits, status, purchasedAt, and expirationDate. Filter by member, status, or expiringBefore. Denied for location managers.',
      inputSchema: z.object({
        status: z.enum(['active', 'expired', 'used', 'cancelled']).optional(),
        memberId: z.number().optional(),
        expiringBefore: z.string().optional(),
        limit: z.number().optional(),
        page: z.number().optional(),
      }),
    },
    async (input) =>
      runTool(ctx, 'list_class_passes', () => MCP_TOOL_HANDLERS.list_class_passes(ctx, input)),
  )

  server.registerTool(
    'get_analytics',
    {
      title: 'Get analytics',
      description:
        'Summary metrics for the pinned studio, including returning customers and account-to-booking conversion. Admins also receive likely churn customers. Denied for location managers. Revenue fields are admin-only.',
      inputSchema: z.object({
        dateFrom: z.string().optional(),
        dateTo: z.string().optional(),
        branchId: z.number().optional(),
      }),
    },
    async (input) =>
      runTool(ctx, 'get_analytics', () => MCP_TOOL_HANDLERS.get_analytics(ctx, input)),
  )

  return server
}
