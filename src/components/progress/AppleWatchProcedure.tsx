import { Card } from "@/components/ui/Card";

interface ProcedureStep {
  position: number;
  title: string;
  instruction: string;
}

interface AppleWatchProcedureProps {
  procedure: {
    title: string;
    summary: string;
    steps: ProcedureStep[];
  } | null;
}

export function AppleWatchProcedure({ procedure }: AppleWatchProcedureProps) {
  if (!procedure) {
    return null;
  }

  return (
    <Card title={procedure.title} subtitle={procedure.summary}>
      <ol className="space-y-4">
        {procedure.steps.map((step) => (
          <li key={step.position} className="flex gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-afc-gold/40 text-sm font-semibold text-afc-gold">
              {step.position}
            </span>
            <div>
              <p className="font-medium text-afc-white">{step.title}</p>
              <p className="mt-1 text-sm text-afc-soft-grey">{step.instruction}</p>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}
