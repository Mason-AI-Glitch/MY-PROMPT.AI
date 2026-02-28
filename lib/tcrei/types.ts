export type Step = "task" | "context" | "reference" | "evaluate" | "iterate";

export type Role = "coach" | "user";

export type HistoryMessage = {
  role: Role;
  content: string;
};

export type Draft = {
  task?: string;
  context?: string;
  reference?: string;
};

export type Evaluation = {
  issues: string[];
  missing: string[];
  strengths: string[];
};

export type FinalOutput = {
  finalPrompt: string;
  whyItWorks: string;
  reuseTips: string;
};

export type SessionState = {
  step: Step;
  draft: Draft;
  evaluation?: Evaluation;
  final?: FinalOutput;
};

