import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@repo/ui/components/ui/card";
import { Skeleton } from "@repo/ui/components/ui/skeleton";

export default function CardSkeleton({
  label = "Loading payment form…",
}: {
  label?: string;
}) {
  return (
    <Card
      className="w-full"
      aria-busy="true"
      aria-live="polite"
      data-testid="payment-form-loading"
    >
      <CardHeader>
        <CardTitle className="text-base font-medium text-foreground">
          {label}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          This can take a moment on slower connections.
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Card number skeleton */}
        <div className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-full" />
        </div>

        {/* Expiry and CVC skeleton */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Skeleton className="h-4 w-12" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-8" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>

        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
        </div>
      </CardContent>
      <CardFooter>
        <Skeleton className="h-10 w-24 ml-auto" />
      </CardFooter>
    </Card>
  );
}

