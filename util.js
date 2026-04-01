const fs = require("fs");
const path = require("path");
const axios = require("axios");

// 🔧 CONFIG
const BASE_URL = "http://localhost:1337/api";
const TOKEN = "82b0893fabf78f64f5af64bce23ae83436ef33fcc057e79a46b178b8c1d2234d1e397cd5b4980522366ec4d319fd474fbcfd5952676f7fb57b2c572b920b53f210b4a862e0403d0e35061aab8f8092f42e223fde111f7e325f8b3e24040412bf0eb64614bc9e51227683e17c222092ce80837c03db1f2aad31c446f899cf897a";

// ✅ Check if folder has subfolders
function hasSubFolders(dirPath) {
  const items = fs.readdirSync(dirPath);
  return items.some((item) =>
    fs.lstatSync(path.join(dirPath, item)).isDirectory()
  );
}

// ✅ Get subfolders only
function getSubFolders(dirPath) {
  return fs
    .readdirSync(dirPath)
    .filter((item) =>
      fs.lstatSync(path.join(dirPath, item)).isDirectory()
    );
}

// ✅ Create Tab ONLY (no files)
async function createTab(api, data) {
  try {
    const payload = {
      tab: data.tab,
      slug: data.slug,
      order: String(data.order),
      showOnDisclosureUnderRegulation:
        data.showOnDisclosureUnderRegulation ?? false,
    };

    // ✅ Add ONLY if exists (safe)
    if (data.MenuName) {
      payload.MenuName = data.MenuName; // ⚠️ change if needed
    }

    if (data.NameForDisclosureUnderRegulation) {
      payload.NameForDisclosureUnderRegulation =
        data.NameForDisclosureUnderRegulation; // ⚠️ change if needed
    }

    const res = await axios.post(
      `${BASE_URL}${api}`,
      { data: payload },
      {
        headers: {
          Authorization: `Bearer ${TOKEN}`,
        },
      }
    );

    console.log("✅ Created:", data.tab);
    return res.data.data.id;
  } catch (err) {
    const message = err.response?.data?.error?.message;

    if (message?.includes("unique")) {
      console.log("⚠️ Already exists:", data.tab);
      return null;
    }

    console.error("❌ Error:", data.tab);
    console.error(err.response?.data || err.message);
  }
}
module.exports = {
  hasSubFolders,
  getSubFolders,
  createTab,
};