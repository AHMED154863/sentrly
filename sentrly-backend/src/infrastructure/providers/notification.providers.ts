import type { NotificationChannel } from '../../modules/notifications/notification.model';

export interface OutgoingMessage {
  recipient: string;
  subject?: string;
  body: string;
  payload?: Record<string, unknown>;
  attempt: number;
}

export interface NotificationProvider {
  name: string;
  channel: NotificationChannel;
  send(message: OutgoingMessage): Promise<void>;
}

/**
 * The three providers are mocks on purpose: real SMS and WhatsApp cost money and
 * need a business account, and the spec asks for mock SMS and mock WhatsApp.
 * They behave like a real provider in the one way that matters for the queue:
 * they can fail, so retry and the attempts log are exercised for real.
 */
function shouldFail(payload: Record<string, unknown> | undefined, attempt: number): string | null {
  const mode = payload?.simulate;
  if (mode === 'always_fail') {
    return 'provider_rejected_message';
  }
  if (mode === 'fail_twice' && attempt <= 2) {
    return `provider_temporary_failure_attempt_${attempt}`;
  }
  return null;
}

function createMockProvider(name: string, channel: NotificationChannel): NotificationProvider {
  return {
    name,
    channel,
    async send(message) {
      const failure = shouldFail(message.payload, message.attempt);
      if (failure) {
        throw new Error(failure);
      }
      // A real provider call goes here. Nothing is written to disk or the network.
    },
  };
}

const PROVIDERS: Record<NotificationChannel, NotificationProvider> = {
  email: createMockProvider('mock-email', 'email'),
  sms: createMockProvider('mock-sms', 'sms'),
  whatsapp: createMockProvider('mock-whatsapp', 'whatsapp'),
};

export function getProvider(channel: NotificationChannel): NotificationProvider {
  return PROVIDERS[channel];
}
