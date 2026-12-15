type Action = { label: string; run: () => void };
type Confirmation = {
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  alternative?: Action;
};
type Tone = 'success' | 'warning' | 'info' | 'error';
export type Feedback = {
  title: string;
  message: string;
  tone: Tone;
  confirmation?: Confirmation;
  onDismiss?: () => void;
};

let current: Feedback | null = null;
const listeners = new Set<() => void>();
export const readFeedback = () => current;
export function subscribeFeedback(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function publish(next: Feedback | null) {
  current = next;
  listeners.forEach(listener => listener());
}

export function dismissFeedback(item: Feedback, action?: () => void) {
  if (current !== item) return;
  publish(null);
  (action ?? item.onDismiss)?.();
}

export function notify(title: string, message: string, onDismiss?: () => void, tone?: Tone) {
  if (current?.confirmation) return;
  const level = tone ?? (/updated|saved|ready|imported|complete|queued|created/i.test(title) ? 'success'
    : /unavailable|unsupported|too large|empty/i.test(title) ? 'warning'
    : /failed|unable|could not|not updated/i.test(title) ? 'error' : 'info');
  publish({ title, message, onDismiss, tone: level });
}

export function confirmAction(options: Confirmation) {
  if (!current?.confirmation) publish({ ...options, tone: 'info', confirmation: options });
}
