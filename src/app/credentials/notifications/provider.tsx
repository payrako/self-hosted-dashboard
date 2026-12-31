import { providers, type Channel } from "./model";

type Props = { provider: Channel["provider"] };

export function ProviderIcon({ provider }: Props) {
  return (
    <span
      className="p-payment-logo noticeLogo"
      data-brand={provider}
      aria-hidden="true"
    />
  );
}

export function ProviderName({ provider }: Props) {
  return (
    <span className="noticeProvider">
      <ProviderIcon provider={provider} />
      {providers[provider]}
    </span>
  );
}
