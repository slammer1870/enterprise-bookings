import type { CollectionConfig, Field } from 'payload'

import { isAdmin } from '@/access/userTenantAccess'

const adminOnlyAccess = ({ req: { user } }: { req: { user?: unknown } }): boolean =>
  Boolean(user && isAdmin(user))

function baText(name: string, extra: Partial<Field> = {}): Field {
  return {
    name,
    type: 'text',
    custom: { betterAuthFieldKey: name },
    ...extra,
  } as Field
}

function baTextMany(name: string, extra: Partial<Field> = {}): Field {
  return {
    name,
    type: 'text',
    hasMany: true,
    custom: { betterAuthFieldKey: name },
    ...extra,
  } as Field
}

function baCheckbox(name: string, extra: Partial<Field> = {}): Field {
  return {
    name,
    type: 'checkbox',
    custom: { betterAuthFieldKey: name },
    ...extra,
  } as Field
}

function baDate(name: string, extra: Partial<Field> = {}): Field {
  return {
    name,
    type: 'date',
    custom: { betterAuthFieldKey: name },
    ...extra,
  } as Field
}

function baNumber(name: string, extra: Partial<Field> = {}): Field {
  return {
    name,
    type: 'number',
    custom: { betterAuthFieldKey: name },
    ...extra,
  } as Field
}

function baJson(name: string, extra: Partial<Field> = {}): Field {
  return {
    name,
    type: 'json',
    custom: { betterAuthFieldKey: name },
    ...extra,
  } as Field
}

const hiddenAdmin = {
  hidden: true,
  group: 'Auth',
} as const

const adminOnly = {
  admin: adminOnlyAccess,
  read: adminOnlyAccess,
  create: adminOnlyAccess,
  update: adminOnlyAccess,
  delete: adminOnlyAccess,
}

function oauthCollection(
  slug: string,
  modelKey: string,
  fields: Field[],
  extra: Partial<CollectionConfig> = {},
): CollectionConfig {
  return {
    slug,
    admin: hiddenAdmin,
    access: adminOnly,
    timestamps: extra.timestamps ?? false,
    custom: { betterAuthModelKey: modelKey },
    fields,
    ...extra,
  }
}

export const OAuthClient: CollectionConfig = oauthCollection('oauthClient', 'oauthClient', [
  baText('clientId', { unique: true, required: true, index: true }),
  baText('clientSecret'),
  baText('clientDiscoveryId'),
  baCheckbox('disabled', { defaultValue: false }),
  baCheckbox('skipConsent'),
  baCheckbox('enableEndSession'),
  baText('subjectType'),
  baTextMany('scopes'),
  baTextMany('clientCredentialsScopes'),
  baText('userId', { index: true }),
  baText('name'),
  baText('uri'),
  baText('icon'),
  baTextMany('contacts'),
  baText('tos'),
  baText('policy'),
  baText('softwareId'),
  baText('softwareVersion'),
  baText('softwareStatement'),
  baTextMany('redirectUris', { required: true }),
  baTextMany('postLogoutRedirectUris'),
  baText('backchannelLogoutUri'),
  baCheckbox('backchannelLogoutSessionRequired'),
  baText('tokenEndpointAuthMethod'),
  baText('applicationType'),
  baText('jwks'),
  baText('jwksUri'),
  baTextMany('grantTypes'),
  baTextMany('responseTypes'),
  baCheckbox('requirePKCE'),
  baCheckbox('dpopBoundAccessTokens', { defaultValue: false }),
  baText('referenceId'),
  baJson('metadata'),
  baDate('createdAt'),
  baDate('updatedAt'),
])

export const OAuthResource: CollectionConfig = oauthCollection('oauthResource', 'oauthResource', [
  baText('identifier', { unique: true, required: true, index: true }),
  baText('name', { required: true }),
  baNumber('accessTokenTtl'),
  baNumber('refreshTokenTtl'),
  baText('signingAlgorithm'),
  baText('signingKeyId'),
  baTextMany('allowedScopes'),
  baJson('customClaims'),
  baCheckbox('dpopBoundAccessTokensRequired', { defaultValue: false }),
  baCheckbox('disabled', { defaultValue: false }),
  baNumber('policyVersion', { defaultValue: 1 }),
  baJson('metadata'),
  baDate('createdAt'),
  baDate('updatedAt'),
])

export const OAuthClientResource: CollectionConfig = oauthCollection(
  'oauthClientResource',
  'oauthClientResource',
  [
    baText('clientId', { required: true, index: true }),
    baText('resourceId', { required: true, index: true }),
    baJson('metadata'),
    baDate('createdAt'),
  ],
  {
    timestamps: false,
    indexes: [{ fields: ['clientId', 'resourceId'], unique: true }],
  },
)

export const OAuthRefreshToken: CollectionConfig = oauthCollection(
  'oauthRefreshToken',
  'oauthRefreshToken',
  [
    baText('token', { unique: true, required: true, index: true }),
    baText('clientId', { required: true, index: true }),
    baText('sessionId', { index: true }),
    baText('userId', { required: true, index: true }),
    baText('referenceId', { index: true }),
    baText('authorizationCodeId', { index: true }),
    baTextMany('resources'),
    baTextMany('requestedUserInfoClaims'),
    baDate('expiresAt'),
    baDate('revoked'),
    baDate('rotatedAt'),
    baText('rotationReplayResponse'),
    baDate('rotationReplayExpiresAt'),
    baDate('authTime'),
    baJson('confirmation'),
    baTextMany('scopes', { required: true }),
    baDate('createdAt'),
  ],
  { timestamps: false },
)

export const OAuthAccessToken: CollectionConfig = oauthCollection(
  'oauthAccessToken',
  'oauthAccessToken',
  [
    baText('token', { unique: true, index: true }),
    baText('clientId', { required: true, index: true }),
    baText('sessionId', { index: true }),
    baText('userId', { index: true }),
    baText('referenceId', { index: true }),
    baText('authorizationCodeId', { index: true }),
    baTextMany('resources'),
    baTextMany('requestedUserInfoClaims'),
    baText('refreshId', { index: true }),
    baDate('expiresAt'),
    baDate('revoked'),
    baJson('confirmation'),
    baTextMany('scopes', { required: true }),
    baDate('createdAt'),
  ],
  { timestamps: false },
)

export const OAuthConsent: CollectionConfig = oauthCollection('oauthConsent', 'oauthConsent', [
  baText('clientId', { required: true, index: true }),
  baText('userId', { index: true }),
  baText('referenceId', { index: true }),
  baTextMany('resources'),
  baTextMany('requestedUserInfoClaims'),
  baTextMany('scopes', { required: true }),
  baDate('createdAt'),
  baDate('updatedAt'),
])

export const OAuthClientAssertion: CollectionConfig = oauthCollection(
  'oauthClientAssertion',
  'oauthClientAssertion',
  [
    {
      name: 'id',
      type: 'text',
      custom: { betterAuthFieldKey: 'id' },
    },
    baDate('expiresAt', { required: true }),
  ],
  { timestamps: false },
)

export const BETTER_AUTH_OAUTH_COLLECTIONS: CollectionConfig[] = [
  OAuthClient,
  OAuthResource,
  OAuthClientResource,
  OAuthRefreshToken,
  OAuthAccessToken,
  OAuthConsent,
  OAuthClientAssertion,
]

export const BETTER_AUTH_OAUTH_COLLECTION_SLUGS = BETTER_AUTH_OAUTH_COLLECTIONS.map(
  (collection) => collection.slug,
)
