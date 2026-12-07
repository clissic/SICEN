import { fineDatetimeForUpdate, toFineDatetimeUtc } from "../../../utils/fineDatetime.js";

export function fineDatetimePlugin(schema) {
  schema.add({ fine_datetime_utc: { type: Date, default: null, index: true } });

  schema.pre("validate", function () {
    this.fine_datetime_utc = toFineDatetimeUtc(this.fine_date, this.fine_time);
  });

  schema.pre("findOneAndUpdate", async function () {
    const update = this.getUpdate() ?? {};
    const needsCurrent =
      (update.fine_date !== undefined) !== (update.fine_time !== undefined);
    const current = needsCurrent
      ? await this.model.findOne(this.getQuery()).select("fine_date fine_time").lean()
      : null;
    const resolved = fineDatetimeForUpdate(update, current);
    if (resolved !== undefined) this.set({ fine_datetime_utc: resolved });
  });
}
