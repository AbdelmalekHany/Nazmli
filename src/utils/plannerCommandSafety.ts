const MAX_COMMAND_LENGTH = 400;

const SAFE_COMMAND_HEAD =
  /^(?:add|new task|schedule|finished|finish|complete|completed|reopen|uncheck|delete|remove|cancel|clear|move|reschedule|postpone|delay|shift|unschedule|change|update|make|set|rename|retitle|split|show|list|view|my tasks|my progress|my stats|my streak|my level|focus time|what|how|next prayer|all prayers|prayer times|i prayed|prayed|free time|workload|check|start|pause|undo|help|plan|auto-?schedule|carry over|this week|when|done habit|add habit|note|quick note|jot down|i have|completed today|done today|overdue|أضف|اضف|ضيف|سجل|خلصت|احذف|امسح|انقل|اجل|أجل|رتب|مواقيت|صليت|عاداتي|ملاحظة|ملاحظه|إنجازي|تقدمي|تراجع|مساعدة)(?=\s|:|$)/i;

export function isSafePlannerCommand(command: string): boolean {
  const parts = command
    .split(/[\n;؛]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (!parts.length || parts.length > 5) return false;

  return parts.every(
    (part) =>
      part.length <= MAX_COMMAND_LENGTH && SAFE_COMMAND_HEAD.test(part),
  );
}
