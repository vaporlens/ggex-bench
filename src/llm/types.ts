import type { generateText } from "ai";
import type z from "zod";

export type GenArgs = Partial<Parameters<typeof generateText>[0]>;
export type GenObjectArgs<T> = GenArgs & {
  schema: z.Schema<T>;
  schemaName: string;
  schemaDescription: string;
};
export type { ModelMessage } from "ai";
