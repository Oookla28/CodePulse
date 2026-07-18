import { api as cloudBase, normalizeMarkdown } from "./api.cloud.js";
import { migrateLegacyAccount } from "./legacyMigration.js";

async function migrate(user) {
  if (!user) return user;
  await migrateLegacyAccount(user);
  return user;
}

export { normalizeMarkdown };

export const api = {
  ...cloudBase,
  async getSessionUser() { return migrate(await cloudBase.getSessionUser()); },
  async register(values) { return migrate(await cloudBase.register(values)); },
  async login(values) { return migrate(await cloudBase.login(values)); },
  async me() { return migrate(await cloudBase.me()); },
  subscribeAuth(callback) {
    return cloudBase.subscribeAuth((user) => {
      if (!user) { callback(null); return; }
      migrate(user).then(callback).catch(() => callback(user));
    });
  },
};
