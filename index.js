// ======================================================
// OMEDO - API (Vercel Serverless Function)
// Pengganti api.php → route via ?action=...
// ======================================================

const SUPABASE_URL = "https://jtlpjbjvolflknhowcaf.supabase.co/rest/v1/";
const API_KEY      = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp0bHBqYmp2b2xmbGtuaG93Y2FmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgzMTMzMTcsImV4cCI6MjA5Mzg4OTMxN30.VXQBM9zuimC2T0C49GH8ErN2UcXnaz7QPjG1C_ypaKM";

const headers = {
  "apikey":        API_KEY,
  "Authorization": `Bearer ${API_KEY}`,
  "Content-Type":  "application/json",
  "Prefer":        "return=representation",
};

// ======================================================
// HELPER: REQUEST SUPABASE
// ======================================================

async function requestSupabase(method, endpoint, data = null) {

  const options = {
    method,
    headers,
  };

  if (data) {
    options.body = JSON.stringify(data);
  }

  const res  = await fetch(SUPABASE_URL + endpoint, options);
  const text = await res.text();
  return text;
}

// ======================================================
// HELPER: PARSE BODY (form-urlencoded atau JSON)
// ======================================================

async function parseBody(req) {

  const ct = req.headers.get("content-type") || "";

  if (ct.includes("application/json")) {
    return await req.json();
  }

  if (ct.includes("application/x-www-form-urlencoded")) {
    const text   = await req.text();
    const params = new URLSearchParams(text);
    const obj    = {};
    for (const [k, v] of params.entries()) {
      obj[k] = v;
    }
    return obj;
  }

  return {};
}

// ======================================================
// MAIN HANDLER
// ======================================================

export default async function handler(req) {

  const url    = new URL(req.url);
  const action = url.searchParams.get("action") || "";

  // CORS agar bisa dipanggil dari frontend Vercel
  const corsHeaders = {
    "Access-Control-Allow-Origin":  "*",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type":                 "application/json",
  };

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  // ======================================================
  // TAMBAH JADWAL
  // ======================================================

  if (action === "tambah_jadwal") {

    const body = await parseBody(req);

    let jam      = body.jam      || "";
    let kategori = body.kategori || "";

    // VALIDASI

    if (jam === "") {
      return new Response(
        JSON.stringify({ status: false, message: "Jam kosong" }),
        { headers: corsHeaders }
      );
    }

    // AUTO KATEGORI

    if (kategori === "") {

      const jamInt = parseInt(jam.substring(0, 2));

      if (jamInt >= 5 && jamInt < 11) {
        kategori = "Pagi";
      } else if (jamInt >= 11 && jamInt < 16) {
        kategori = "Siang";
      } else {
        kategori = "Malam";
      }
    }

    // CEK DATA SUDAH ADA ATAU BELUM

    const cek     = await requestSupabase("GET", "jadwal_obat?kategori=eq." + encodeURIComponent(kategori));
    const cekData = JSON.parse(cek);

    let response;

    if (Array.isArray(cekData) && cekData.length > 0) {

      // UPDATE

      response = await requestSupabase(
        "PATCH",
        "jadwal_obat?kategori=eq." + encodeURIComponent(kategori),
        { jam, status: "aktif" }
      );

    } else {

      // INSERT

      response = await requestSupabase(
        "POST",
        "jadwal_obat",
        { kategori, jam, status: "aktif" }
      );
    }

    return new Response(response, { headers: corsHeaders });
  }

  // ======================================================
  // AMBIL JADWAL
  // ======================================================

  if (action === "ambil_jadwal") {

    const data = await requestSupabase("GET", "jadwal_obat?select=*&order=id.asc");
    return new Response(data, { headers: corsHeaders });
  }

  // ======================================================
  // AMBIL HISTORY
  // ======================================================

  if (action === "ambil_history") {

    const data = await requestSupabase("GET", "history_pengambilan?select=*&order=id.desc");
    return new Response(data, { headers: corsHeaders });
  }

  // ======================================================
  // INSERT HISTORY
  // ======================================================

  if (action === "insert_history") {

    const body = await parseBody(req);

    if (!body.jadwal_id || !body.jadwal_jam || !body.waktu_diambil || !body.status) {
      return new Response(
        JSON.stringify({ status: false, message: "Data tidak lengkap" }),
        { headers: corsHeaders }
      );
    }

    const data = {
      jadwal_id:    body.jadwal_id,
      jadwal_jam:   body.jadwal_jam,
      waktu_diambil: body.waktu_diambil,
      status:       body.status,
    };

    const response = await requestSupabase("POST", "history_pengambilan", data);
    return new Response(response, { headers: corsHeaders });
  }

  // ======================================================
  // DEFAULT
  // ======================================================

  return new Response(
    JSON.stringify({ status: false, message: "Action tidak ditemukan" }),
    { headers: corsHeaders }
  );
}

export const config = {
  runtime: "edge",
};
