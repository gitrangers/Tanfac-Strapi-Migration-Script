const fs = require("fs");
const path = require("path");
const axios = require("axios");
const FormData = require("form-data");

// 🔐 CONFIG
const BASE_URL = "http://localhost:1337/api";
const TOKEN = "82b0893fabf78f64f5af64bce23ae83436ef33fcc057e79a46b178b8c1d2234d1e397cd5b4980522366ec4d319fd474fbcfd5952676f7fb57b2c572b920b53f210b4a862e0403d0e35061aab8f8092f42e223fde111f7e325f8b3e24040412bf0eb64614bc9e51227683e17c222092ce80837c03db1f2aad31c446f899cf897a";

// 📁 ROOT FOLDER
const ROOT = path.join(
  __dirname,
  "data",
  "Results, Reports and Returns/Half yearly & Quarterly Financial Results"
);

// 🔹 Generate FY name
function getFY(end) {
  return `FY${end.toString().slice(-2)}`;
}

// 🔹 Get TAB documentId
async function getTabDocId() {
  const slug = "half-yearly-and-quarterly-financial-results";

  const res = await axios.get(
    `${BASE_URL}/result-report-tabs?filters[slug][$eq]=${slug}`,
    {
      headers: { Authorization: `Bearer ${TOKEN}` },
    }
  );

  return res.data.data[0]?.documentId;
}

// 🔹 Get FY documentId
async function getFYDocId(name) {
  const res = await axios.get(
    `${BASE_URL}/financial-years?filters[name][$eq]=${name}`,
    {
      headers: { Authorization: `Bearer ${TOKEN}` },
    }
  );

  if (!res.data.data.length) {
    console.log("❌ FY NOT FOUND:", name);
    return null;
  }

  return res.data.data[0].documentId;
}

// 🔹 Upload file (reuse if exists)
async function uploadFile(filePath, newName) {
  try {
    const form = new FormData();
    form.append("files", fs.createReadStream(filePath), newName);

    const res = await axios.post(`${BASE_URL}/upload`, form, {
      headers: {
        ...form.getHeaders(),
        Authorization: `Bearer ${TOKEN}`,
      },
    });

    return res.data[0].id;
  } catch (err) {
    if (err.response?.data?.error?.message?.includes("already uploaded")) {
      console.log("⚠️ File exists, reusing:", newName);

      const res = await axios.get(
        `${BASE_URL}/upload/files?filters[name][$eq]=${newName}`,
        {
          headers: { Authorization: `Bearer ${TOKEN}` },
        }
      );

      return res.data[0]?.id;
    }

    throw err;
  }
}

// 🔹 Get existing entry
async function getExistingEntry(title) {
  const res = await axios.get(
    `${BASE_URL}/results-reports-and-returns?filters[title][$eq]=${title}`,
    {
      headers: { Authorization: `Bearer ${TOKEN}` },
    }
  );

  return res.data.data[0] || null;
}

// 🔹 CREATE OR UPDATE ENTRY
async function createOrUpdateEntry(title, fileId, tabDocId, fyDocId, quarter) {
  const existing = await getExistingEntry(title);

  const payload = {
    title,
    pdf: fileId,

    // ✅ RELATIONS (STRAPI v5 CORRECT FORMAT)
    tab: {
  documentId: tabDocId
},
    financialYear: {
  documentId: fyDocId
},
showOnHome: false,
    // ✅ DYNAMIC ZONE
    periodyear: [
      {
        __component: "investor.quarterly-years",
        quarterly: quarter,
      },
    ],
  };

  if (existing) {
    // 🔥 IMPORTANT FIX: use ID (NOT documentId)
    await axios.put(
      `${BASE_URL}/results-reports-and-returns/${existing.id}`,
      { data: payload },
      {
        headers: { Authorization: `Bearer ${TOKEN}` },
      }
    );

    console.log("🔄 Updated:", title);
  } else {
    await axios.post(
      `${BASE_URL}/results-reports-and-returns`,
      { data: payload },
      {
        headers: { Authorization: `Bearer ${TOKEN}` },
      }
    );

    console.log("✅ Created:", title);
  }
}

// 🚀 MAIN
async function run() {
  try {
    console.log("🚀 Script started...");

    const tabDocId = await getTabDocId();

    if (!tabDocId) {
      console.log("❌ Tab not found");
      return;
    }

    const years = fs
  .readdirSync(ROOT)
  .filter(f => fs.lstatSync(path.join(ROOT, f)).isDirectory())
  .sort((a, b) => {
    const aStart = parseInt(a.split("-")[0]);
    const bStart = parseInt(b.split("-")[0]);
    return aStart - bStart; // ASC (FY23 → FY24 → FY25)
  });

    for (const yearFolder of years) {
      const yearPath = path.join(ROOT, yearFolder);

      if (!fs.lstatSync(yearPath).isDirectory()) continue;

      const start = parseInt(yearFolder.split("-")[0]);
      const fyName = getFY(start);

      const fyDocId = await getFYDocId(fyName);

      if (!fyDocId) {
        console.log("⛔ Skipping:", fyName);
        continue;
      }

      console.log("📁 Year:", yearFolder, "|", fyName);

      const quarters = fs.readdirSync(yearPath);

      for (const quarter of quarters) {
        const quarterPath = path.join(yearPath, quarter);

        if (!fs.lstatSync(quarterPath).isDirectory()) continue;

        const files = fs.readdirSync(quarterPath);

        for (const file of files) {
          if (!file.endsWith(".pdf")) continue;

          const filePath = path.join(quarterPath, file);

          const newFileName = `${yearFolder}-${quarter}.pdf`;
          const title = `${fyName} - ${quarter}`;

          console.log("📄 Processing:", newFileName);

          const fileId = await uploadFile(filePath, newFileName);

          await createOrUpdateEntry(
            title,
            fileId,
            tabDocId,
            fyDocId,
            quarter
          );
        }
      }
    }

    console.log("🎉 DONE — ALL DATA FIXED");
  } catch (err) {
    console.log("❌ FULL ERROR ↓↓↓");
    console.log(JSON.stringify(err.response?.data, null, 2));
  }
}

run();