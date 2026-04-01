const fs = require("fs");
const path = require("path");
const axios = require("axios");
const FormData = require("form-data");

// 🔐 CONFIG
const BASE_URL = "http://localhost:1337/api";
const TOKEN = "82b0893fabf78f64f5af64bce23ae83436ef33fcc057e79a46b178b8c1d2234d1e397cd5b4980522366ec4d319fd474fbcfd5952676f7fb57b2c572b920b53f210b4a862e0403d0e35061aab8f8092f42e223fde111f7e325f8b3e24040412bf0eb64614bc9e51227683e17c222092ce80837c03db1f2aad31c446f899cf897a";

// 📁 Folder
const ROOT = path.join(__dirname, "data", "Results, Reports and Returns","Secretarial Compliance Report");

// 🔹 Extract FY
function extractFY(fileName) {
  const match = fileName.match(/(\d{4})-(\d{2})/);

  if (match) {
    // 👉 Take SECOND part (end year)
    return `FY${match[2]}`;
  }

  return null;
}

// 🔹 Get TAB
async function getTabDocId() {
  const slug = "secretarial-compliance-report"; // 👈 IMPORTANT

  const res = await axios.get(
    `${BASE_URL}/result-report-tabs?filters[slug][$eq]=${slug}`,
    {
      headers: { Authorization: `Bearer ${TOKEN}` },
    }
  );

  return res.data.data[0]?.documentId;
}

// 🔹 Get FY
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

// 🔹 Upload File
async function uploadFile(filePath, fileName) {
  const form = new FormData();
  form.append("files", fs.createReadStream(filePath), fileName);

  const res = await axios.post(`${BASE_URL}/upload`, form, {
    headers: {
      ...form.getHeaders(),
      Authorization: `Bearer ${TOKEN}`,
    },
  });

  return res.data[0].id;
}

// 🔹 Check existing
async function getExistingEntry(title) {
  const res = await axios.get(
    `${BASE_URL}/results-reports-and-returns?filters[title][$eq]=${title}`,
    {
      headers: { Authorization: `Bearer ${TOKEN}` },
    }
  );

  return res.data.data[0] || null;
}

// 🔹 Create / Update (FINAL SAFE VERSION)
async function createOrUpdateEntry(title, fileId, tabDocId, fyDocId) {
  const existing = await getExistingEntry(title);

  const payload = {
    title,

    // ✅ MEDIA (most stable)
    pdf: fileId,

    // ✅ RELATIONS (documentId works in your setup)
    tab: tabDocId,
    financialYear: fyDocId,
showOnHome: false,
    publishedAt: new Date(),
  };

  console.log("🚀 PAYLOAD:", JSON.stringify(payload, null, 2));

  try {
    if (existing) {
      await axios.put(
        `${BASE_URL}/results-reports-and-returns/${existing.documentId}`,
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
  } catch (err) {
    console.log("❌ CREATE/UPDATE ERROR:");
    console.log(err.response?.data);
    console.log(err.response?.data?.error?.details);
  }
}

// 🚀 MAIN
async function run() {
  try {
    console.log("🚀 Secretarial Compliance Upload Started...");

    const tabDocId = await getTabDocId();

    if (!tabDocId) {
      console.log("❌ TAB NOT FOUND (check slug)");
      return;
    }

    const files = fs.readdirSync(ROOT);

    for (const file of files) {
      if (!file.endsWith(".pdf")) continue;

      const filePath = path.join(ROOT, file);

      const title = file.replace(".pdf", "");
      const fyName = extractFY(file);

      if (!fyName) {
        console.log("⛔ FY NOT DETECTED:", file);
        continue;
      }

      const fyDocId = await getFYDocId(fyName);
      if (!fyDocId) continue;

      console.log("📄 Processing:", title, "|", fyName);

      const fileId = await uploadFile(filePath, file);

      await createOrUpdateEntry(title, fileId, tabDocId, fyDocId);
    }

    console.log("🎉 DONE — Secretarial Compliance Uploaded");
  } catch (err) {
    console.log("❌ MAIN ERROR:");
    console.log(err.response?.data || err.message);
  }
}

run();