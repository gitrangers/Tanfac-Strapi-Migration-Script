const axios = require("axios");

// 🔐 CONFIG
const BASE_URL = "http://localhost:1337/api";
const TOKEN = "82b0893fabf78f64f5af64bce23ae83436ef33fcc057e79a46b178b8c1d2234d1e397cd5b4980522366ec4d319fd474fbcfd5952676f7fb57b2c572b920b53f210b4a862e0403d0e35061aab8f8092f42e223fde111f7e325f8b3e24040412bf0eb64614bc9e51227683e17c222092ce80837c03db1f2aad31c446f899cf897a";

// 🔹 Generate FY name
function generateFYName(start) {
  return `FY${start.toString().slice(-2)}`;
}

// 🔹 Create FY if not exists
async function createFinancialYear(start) {
  const end = start + 1;
  const name = generateFYName(start);

  // 🔍 Check if exists
  const res = await axios.get(
    `${BASE_URL}/financial-years?filters[name][$eq]=${name}`,
    {
      headers: { Authorization: `Bearer ${TOKEN}` },
    }
  );

  if (res.data.data.length > 0) {
    console.log("⚠️ Exists:", name);
    return;
  }

  // ✅ Create
  await axios.post(
    `${BASE_URL}/financial-years`,
    {
      data: {
        name,
        start: start.toString(),
        end: end.toString(),
      },
    },
    {
      headers: { Authorization: `Bearer ${TOKEN}` },
    }
  );

  console.log("✅ Created:", name);
}

// 🚀 MAIN
async function run() {
  console.log("🚀 Creating Financial Years...");

  for (let year = 2010; year <= 2026; year++) {
    await createFinancialYear(year);
  }

  console.log("🎉 DONE (2010 → 2026)");
}

run();