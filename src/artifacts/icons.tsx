import { FileText, Layers, ListChecks, Workflow, AppWindow, Table, Presentation, ChartColumn } from "lucide-react";
import type { Kind } from "./types";
const MAP = { document: FileText, flashcards: Layers, quiz: ListChecks, diagram: Workflow, html: AppWindow, spreadsheet: Table, presentation: Presentation, chart: ChartColumn } as const;
export const KindIcon = ({ kind, size = 20 }: { kind: Kind; size?: number }) => { const I = MAP[kind]; return <I size={size} strokeWidth={1.5} aria-hidden />; };
