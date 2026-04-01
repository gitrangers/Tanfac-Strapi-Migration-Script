const path = require("path");
const fs = require("fs");

const {
  hasSubFolders,
  getSubFolders,
  createTab,
} = require("./util");

// 🔥 ROOT PATH
const ROOT_PATH = "D:/Work/Tanfac-Strapi-Migration-Script/data";

// 🔥 CONFIG
const CONFIG = [
  {
    folder: "Disclosures & Announcements",
    api: "/investor-disclosures-and-announcements-tabs",
  },
  {
    folder: "Governance & Policies",
    api: "/governace-common-tabs",
  },
  {
    folder: "Investors Information",
    api: "/investor-information-tabs",
  },
  {
    folder: "Meetings",
    api: "/investor-meeting-tabs",
  },
  {
    folder: "Results, Reports and Returns",
    api: "/result-report-tabs",
  },
];

// ✅ Auto match folder (avoid ENOENT issue)
function findFolder(basePath, folderName) {
  const folders = fs.readdirSync(basePath);

  return folders.find(
    (f) => f.toLowerCase().trim() === folderName.toLowerCase().trim()
  );
}

function generateSlug(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")         // replace &
    .replace(/[^a-z0-9\s-]/g, "") // remove special chars
    .replace(/\s+/g, "-");        // spaces → hyphen
}

async function processFolder(mainFolder, api) {
  console.log(`\n📁 Processing: ${mainFolder}`);

  const actualFolder = findFolder(ROOT_PATH, mainFolder);

  if (!actualFolder) {
    console.log("❌ Folder NOT FOUND:", mainFolder);
    return;
  }

  const mainPath = path.join(ROOT_PATH, actualFolder);

  if (!hasSubFolders(mainPath)) {
    console.log("⛔ Skipped (no subfolders)");
    return;
  }

  const subFolders = getSubFolders(mainPath);

  let order = 1;

  for (const sub of subFolders) {
    console.log(`➡️ Creating Tab: ${sub}`);

await createTab(api, {
  tab: sub,
  MenuName: mainFolder, // ✅ MAIN FOLDER
  NameForDisclosureUnderRegulation: sub, // ✅ TAB NAME
  slug: generateSlug(sub),
  order: order++,
  showOnDisclosureUnderRegulation: false,
});
  }
}

// 🚀 RUN
async function run() {
  console.log("🚀 Migration Started...\n");

  for (const item of CONFIG) {
    await processFolder(item.folder, item.api);
  }

  console.log("\n🎉 Done!");
}

run();