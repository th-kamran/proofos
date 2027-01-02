// The parts of web-push 4 that the app uses. The package comes without types of its own.
declare module 'web-push' {
  type Subscription = { endpoint: string; keys: { p256dh: string; auth: string } };
  type Options = { vapidDetails?: { subject: string; publicKey: string; privateKey: string }; TTL?: number; urgency?: 'very-low' | 'low' | 'normal' | 'high'; topic?: string; timeout?: number };
  export function generateVAPIDKeys(): { publicKey: string; privateKey: string };
  export function generateRequestDetails(s: Subscription, payload?: string, options?: Options): { method: string; endpoint: string; headers: Record<string, string | number>; body: Buffer };
  export function sendNotification(s: Subscription, payload?: string, options?: Options): Promise<{ statusCode: number }>;
}
