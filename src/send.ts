import { api, errorText } from "./api";
import { useActivity } from "./activity";
import type { Dispatched } from "./types";

// useSend gives the two ways the console acts on a device. What the server
// accepts shows up in the Activity listing (read from the server); what it
// refuses is shown there too, with the server's reason.
export function useSend() {
  const { sent, fail } = useActivity();

  // command: an action that answers with results[].command_id.
  async function command(label: string, device: string, path: string, body: unknown): Promise<void> {
    try {
      const out = await api<Dispatched>("POST", path, body);
      const r = out.results?.[0];
      if (r?.command_id) sent();
      else fail(label, device, r ? `${r.status}${r.error ? ": " + r.error : ""}` : "the server sent no command id");
    } catch (e) {
      fail(label, device, errorText(e));
    }
  }

  // deployment: a call that answers with a deployment_id. Its commands appear
  // in the Activity listing; devices the server skipped are reported here.
  async function deployment(label: string, device: string, method: string, path: string, body: unknown): Promise<void> {
    try {
      const out = await api<{ deployment_id?: string; skipped?: { device_id: string; reason: string }[] | null }>(method, path, body);
      for (const s of out.skipped ?? []) fail(label, s.device_id, "skipped: " + s.reason);
      if (out.deployment_id) sent();
      else fail(label, device, "the server sent no deployment id");
    } catch (e) {
      fail(label, device, errorText(e));
    }
  }

  return { command, deployment };
}
