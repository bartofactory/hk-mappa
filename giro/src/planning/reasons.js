import { clockFromMinutes } from "../shared/time.js";

const TEXT = Object.freeze({
  AFTER_CLOSING: reason => `ci arriveresti alle ${clockFromMinutes(reason.arrival)}, dopo la chiusura`,
  WAIT_TOO_LONG: reason => `apre alle ${clockFromMinutes(reason.opens)}: troppo da aspettare a quell'ora`,
  CLOSES_SOON: reason => `ci arriveresti alle ${clockFromMinutes(reason.arrival)}, troppo vicino alla chiusura delle ${clockFromMinutes(reason.closes)}`,
  CLOSED: reason => `ci arriveresti alle ${clockFromMinutes(reason.arrival)}, quando è chiuso`,
  PAST_WINDOW_END: reason => `non entra nell'orario che hai scelto (finiresti alle ${clockFromMinutes(reason.end)})`,
  NO_RETURN: reason => `poi non torni in hotel entro le ${clockFromMinutes(reason.end)}`,
  NO_TIME: () => "il tempo non basta",
  OPENS_AFTER_END: reason => `apre alle ${clockFromMinutes(reason.opens)}, dopo la fine del giro`,
  OPENS_LATER: reason => `apre alle ${clockFromMinutes(reason.opens)}`,
  PACE_LIMIT: reason => `ritmo ${reason.pace}: al massimo ${reason.maxStops} tappe`,
});

export function reasonText(reason) {
  return TEXT[reason.code]?.(reason) ?? "";
}

export const isTimeBudgetReason = reason => reason.code === "PAST_WINDOW_END" || reason.code === "NO_RETURN";
