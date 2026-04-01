const fs = require("fs");
const path = require("path");
const axios = require("axios");
const FormData = require("form-data");

// 🔧 CONFIG
const BASE_URL = "http://localhost:1337/api";
const TOKEN = "82b0893fabf78f64f5af64bce23ae83436ef33fcc057e79a46b178b8c1d2234d1e397cd5b4980522366ec4d319fd474fbcfd5952676f7fb57b2c572b920b53f210b4a862e0403d0e35061aab8f8092f42e223fde111f7e325f8b3e24040412bf0eb64614bc9e51227683e17c222092ce80837c03db1f2aad31c446f899cf897a";

// 🔥 ROOT FOLDER
const ROOT_PATH = "D:/Work/Tanfac-Strapi-Migration-Script/data";

// 🔥 CONFIG
const CONFIG = [
  {
    folder: "Meetings",
    tabApi: "/investor-meeting-tabs",
    pdfApi: "/investor-meetings",
  },
];

// ✅ Find folder safely
function findFolder(basePath, folderName) {
  const folders = fs.readdirSync(basePath);
  return folders.find(
    (f) => f.toLowerCase().trim() === folderName.toLowerCase().trim()
  );
}

// ✅ Get subfolders
function getSubFolders(dirPath) {
  return fs
    .readdirSync(dirPath)
    .filter((item) =>
      fs.lstatSync(path.join(dirPath, item)).isDirectory()
    );
}

// ✅ Clean title
function getTitle(fileName) {
  return fileName.replace(/\.[^/.]+$/, "");
}

// ✅ Extract year
function extractDate(fileName) {
  // ✅ Format 1: 09-01-2026
  let match = fileName.match(/(\d{2})-(\d{2})-(\d{4})/);

  if (match) {
    return {
      day: parseInt(match[1]),
      month: parseInt(match[2]),
      year: parseInt(match[3]),
    };
  }

  // ✅ Format 2: February 24, 2026
  match = fileName.match(
    /(January|February|March|April|May|June|July|August|September|October|November|December)\s(\d{1,2}),\s(\d{4})/i
  );

  if (match) {
    const months = {
      january: 1,
      february: 2,
      march: 3,
      april: 4,
      may: 5,
      june: 6,
      july: 7,
      august: 8,
      september: 9,
      october: 10,
      november: 11,
      december: 12,
    };

    return {
      day: parseInt(match[2]),
      month: months[match[1].toLowerCase()],
      year: parseInt(match[3]),
    };
  }

  return null;
}

// ✅ Convert to FY (2024 → 2023-24)
function convertToFY(dateObj) {
  if (!dateObj) return null;

  const { month, year } = dateObj;

  let fy;

  if (month >= 4) {
    // Apr-Dec → same FY
    fy = `FY${year.toString().slice(-2)}`;
  } else {
    // Jan-Mar → previous FY
    fy = `FY${(year - 1).toString().slice(-2)}`;
  }

  return fy;
}

// ✅ Get tab documentId
async function getTabId(api, tabName) {
  try {
    const res = await axios.get(
      `${BASE_URL}${api}?filters[tab][$eq]=${encodeURIComponent(tabName)}`,
      {
        headers: { Authorization: `Bearer ${TOKEN}` },
      }
    );

    return res.data.data[0]?.documentId || null;
  } catch (err) {
    console.error("❌ Tab fetch error:", tabName);
    return null;
  }
}

// ✅ Get financial year documentId
async function getFinancialYearIdByFY(fy) {
  if (!fy) return null;

  try {
    const res = await axios.get(
      `${BASE_URL}/financial-years?filters[name][$eq]=${fy}`,
      {
        headers: { Authorization: `Bearer ${TOKEN}` },
      }
    );

    return res.data.data[0]?.documentId || null;
  } catch (err) {
    console.error("❌ FY fetch error:", fy);
    return null;
  }
}

async function createFolder(name) {
  try {
    const res = await axios.post(
      `${BASE_URL}/upload/folders`,
      { name },
      {
        headers: { Authorization: `Bearer ${TOKEN}` },
      }
    );

    return res.data.id;
  } catch (err) {
    // already exists → fetch it
    const res = await axios.get(
      `${BASE_URL}/upload/folders?filters[name][$eq]=${encodeURIComponent(name)}`,
      {
        headers: { Authorization: `Bearer ${TOKEN}` },
      }
    );

    return res.data.data[0]?.id;
  }
}

// ✅ Upload file
async function uploadFile(filePath, folderId) {
  const form = new FormData();
  const fileName = path.basename(filePath);

  form.append("files", fs.createReadStream(filePath), fileName);
  form.append("folder", folderId); // ✅ put inside Meetings

  try {
    const res = await axios.post(`${BASE_URL}/upload`, form, {
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        ...form.getHeaders(),
      },
    });

    return res.data[0].id;
  } catch (err) {
    console.error("❌ Upload Error:", filePath);
    return null;
  }
}

// ✅ Create entry
async function createPdfEntry(api, data) {
  try {
    await axios.post(
      `${BASE_URL}${api}`,
      {
        data: {
          title: data.title,
          pdf: data.pdfId,
          order: data.order,
          showOnHome: false,

          // ✅ FIXED RELATIONS
          tab: {
            connect: [data.tabId],
          },
          financialYear: {
            connect: [data.financialYearId],
          },
        },
      },
      {
        headers: {
          Authorization: `Bearer ${TOKEN}`,
        },
      }
    );

    console.log("✅ Created:", data.title);
  } catch (err) {
    console.error("❌ Error:", data.title);
    console.error(err.response?.data || err.message);
  }
}

// 🚀 PROCESS
async function processFolder(config) {
  console.log(`\n📁 Processing: ${config.folder}`);

  const actualFolder = findFolder(ROOT_PATH, config.folder);

  if (!actualFolder) {
    console.log("❌ Folder NOT FOUND:", config.folder);
    return;
  }

  const mainPath = path.join(ROOT_PATH, actualFolder);
  const subFolders = getSubFolders(mainPath);

  for (const sub of subFolders) {
    console.log(`\n📂 Tab: ${sub}`);

    const tabId = await getTabId(config.tabApi, sub);

    if (!tabId) {
      console.log("⛔ Skipped (tab not found):", sub);
      continue;
    }

    const subPath = path.join(mainPath, sub);
    const files = fs.readdirSync(subPath);

    let order = 1;

    for (const file of files) {
      const fullPath = path.join(subPath, file);

      if (fs.lstatSync(fullPath).isFile()) {
        console.log("📄 Processing:", file);

        const title = getTitle(file);

const dateObj = extractDate(file);
const fy = convertToFY(dateObj);

        console.log("📅 FY:", fy);

        let financialYearId = await getFinancialYearIdByFY(fy);

        // ✅ fallback FY
        if (!financialYearId) {
          console.log("⚠️ FY not found, using FY26 for:", file);
          financialYearId = await getFinancialYearIdByFY("FY26");
        }

        const pdfId = await uploadFile(fullPath);
        if (!pdfId) continue;

        console.log("DEBUG:", {
          tabId,
          financialYearId,
        });

        await createPdfEntry(config.pdfApi, {
          title,
          tabId,
          pdfId,
          financialYearId,
          order: order++,
        });
      }
    }
  }
}

// 🚀 RUN
async function run() {
  console.log("🚀 PDF Migration Started...\n");

  for (const config of CONFIG) {
    await processFolder(config);
  }

  console.log("\n🎉 Migration Completed!");
}

run();