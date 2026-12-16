import prisma from "@/lib/prisma";

export async function getAppleWatchProcedure() {
  const procedure = await prisma.athleteProcedure.findUnique({
    where: { slug: "connect-apple-watch" },
    include: { steps: { orderBy: { position: "asc" } } },
  });

  if (!procedure) {
    return null;
  }

  return {
    slug: procedure.slug,
    title: procedure.title,
    summary: procedure.summary,
    steps: procedure.steps.map((step) => ({
      position: step.position,
      title: step.title,
      instruction: step.instruction,
    })),
  };
}
