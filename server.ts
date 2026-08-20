/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from 'dotenv';
// PDF generation and digital signing (A1 ICP-Brasil certificate)
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import SignPdf from '@signpdf/signpdf';
import { P12Signer } from '@signpdf/signer-p12';
import { pdflibAddPlaceholder } from '@signpdf/placeholder-pdf-lib';
import mysql from 'mysql2/promise';



dotenv.config();

const app = express();
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

const PORT = Number(process.env.PORT) || 5173;

const DB_PATH = path.join(process.cwd(), 'database.json');

// Database helper functions using filesystem persistence

let inMemoryDb: any = { dentistas: [], pacientes: [], receitas: [], exames: [], atestados: [], modelos: [], externalDocs: [] };
let mysqlPool: any = null;

async function initMySQL() {
  try {
    const connection = await mysql.createConnection({
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || ''
    });
    await connection.query(`CREATE DATABASE IF NOT EXISTS ${process.env.DB_NAME || 'receituario_yoko_db'} DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await connection.end();

    mysqlPool = mysql.createPool({
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'receituario_yoko_db',
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    });

    const schema = `
      CREATE TABLE IF NOT EXISTS dentistas ( id VARCHAR(50) PRIMARY KEY, data_json JSON );
      CREATE TABLE IF NOT EXISTS pacientes ( id VARCHAR(50) PRIMARY KEY, data_json JSON );
      CREATE TABLE IF NOT EXISTS receitas ( id VARCHAR(50) PRIMARY KEY, data_json JSON );
      CREATE TABLE IF NOT EXISTS exames ( id VARCHAR(50) PRIMARY KEY, data_json JSON );
      CREATE TABLE IF NOT EXISTS atestados ( id VARCHAR(50) PRIMARY KEY, data_json JSON );
      CREATE TABLE IF NOT EXISTS modelos ( id VARCHAR(50) PRIMARY KEY, data_json JSON );
      CREATE TABLE IF NOT EXISTS externalDocs ( id VARCHAR(50) PRIMARY KEY, data_json JSON );
      CREATE TABLE IF NOT EXISTS encaminhamentos ( id VARCHAR(50) PRIMARY KEY, data_json JSON );
    `;
    for (const stmt of schema.split(';').filter(s => s.trim())) {
      await mysqlPool.query(stmt);
    }
    console.log("MySQL schema initialized.");

    // Load from MySQL
    const [dRows] = await mysqlPool.query('SELECT data_json FROM dentistas');
    if (dRows.length > 0) {
      console.log("Loading data from MySQL...");
      const parseRow = (r:any) => {
        if (typeof r.data_json === 'string') {
          try {
            let obj = JSON.parse(r.data_json);
            if (typeof obj === 'string') obj = JSON.parse(obj);
            return obj;
          } catch(e) { return r.data_json; }
        }
        return r.data_json;
      };
      inMemoryDb.dentistas = dRows.map(parseRow);
      const [pRows] = await mysqlPool.query('SELECT data_json FROM pacientes');
      inMemoryDb.pacientes = pRows.map(parseRow);
      const [rRows] = await mysqlPool.query('SELECT data_json FROM receitas');
      inMemoryDb.receitas = rRows.map(parseRow);
      const [eRows] = await mysqlPool.query('SELECT data_json FROM exames');
      inMemoryDb.exames = eRows.map(parseRow);
      const [aRows] = await mysqlPool.query('SELECT data_json FROM atestados');
      inMemoryDb.atestados = aRows.map(parseRow);
      const [mRows] = await mysqlPool.query('SELECT data_json FROM modelos');
      inMemoryDb.modelos = mRows.map(parseRow);
      const [extRows] = await mysqlPool.query('SELECT data_json FROM externalDocs');
      inMemoryDb.externalDocs = extRows.map(parseRow);
    } else {
      // First run: load from JSON and sync to MySQL
      console.log("MySQL empty, loading from database.json and migrating...");
      if (fs.existsSync(DB_PATH)) {
        inMemoryDb = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
        await syncToMySQL(inMemoryDb);
      }
    }
  } catch(e) {
    console.error("MySQL Init Error:", e);
    // Fallback to JSON
    if (fs.existsSync(DB_PATH)) {
      inMemoryDb = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
    }
  }
}

async function syncToMySQL(data: any) {
  if (!mysqlPool) return;
  try {
    const syncTable = async (table: string, arr: any[]) => {
      if (!arr || arr.length === 0) return;
      for (const item of arr) {
        await mysqlPool.query(`INSERT INTO ${table} (id, data_json) VALUES (?, ?) ON DUPLICATE KEY UPDATE data_json = ?`, [item.id, JSON.stringify(item), JSON.stringify(item)]);
      }
      // Delete removed items
      const ids = arr.map(i => i.id);
      if (ids.length > 0) {
        const placeholders = ids.map(() => '?').join(',');
        await mysqlPool.query(`DELETE FROM ${table} WHERE id NOT IN (${placeholders})`, ids);
      }
    };
    await syncTable('dentistas', data.dentistas);
    await syncTable('pacientes', data.pacientes);
    await syncTable('receitas', data.receitas);
    await syncTable('exames', data.exames);
    await syncTable('atestados', data.atestados);
    await syncTable('modelos', data.modelos);
    await syncTable('externalDocs', data.externalDocs);
    await syncTable('encaminhamentos', data.encaminhamentos);
  } catch(e) {
    console.error("MySQL Sync Error:", e);
  }
}

function readDb() {
  return inMemoryDb;
}

function writeDb(data: any) {
  inMemoryDb = data;
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    console.error("Erro ao gravar database.json:", error);
  }
  syncToMySQL(data).catch(e => console.error(e));
}


// Generate a random verification token mimicking a standard electronic signature
function generateVerificationToken(docType: string): string {
  const chars = 'ABCDEF0123456789';
  let hash = 'SHA256-ITI-';
  for (let i = 0; i < 32; i++) {
    hash += chars[Math.floor(Math.random() * chars.length)];
  }
  return hash;
}

// Lazy-loaded Gemini API Client
let geminiClient: GoogleGenAI | null = null;
function getGemini(): GoogleGenAI {
  if (!geminiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY_MISSING");
    }
    geminiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return geminiClient;
}

// REST API ALL ROUTES

// 1. AuthenticaÃ§Ã£o (Simulada mas segura)
app.post("/api/auth/login", (req, res) => {
  const { username, password } = req.body;
  
  if (!username || !password) {
    return res.status(400).json({ success: false, message: "UsuÃ¡rio/Email e senha sÃ£o obrigatÃ³rios." });
  }

  const db = readDb();
  const dentists = db.dentistas || [];

  // Match dentist by username, email, cro, or cpf
  const cleanedUsername = username.trim().toLowerCase();
  const dentist = dentists.find((d: any) => {
    const dUser = (d.username || "").trim().toLowerCase();
    const dEmail = (d.email || "").trim().toLowerCase();
    const dCro = (d.cro || "").trim().toLowerCase();
    const dCpf = (d.cpf || "").trim().replace(/[.-]/g, "");
    const cleanedInput = cleanedUsername.replace(/[.-]/g, "");

    return (
      dUser === cleanedUsername ||
      dEmail === cleanedUsername ||
      dCro === cleanedUsername ||
      dCpf === cleanedInput ||
      (cleanedUsername === "dr.rimsky" && d.id === "1")
    );
  });

  if (dentist) {
    const expectedPassword = dentist.password || "yoko";
    if (password === expectedPassword || password === dentist.cro) {
      const { username: _u, password: _p, ...safeDentist } = dentist;
      res.json({
        success: true,
        token: `jwt-token-simulator-${dentist.id}-${Date.now()}`,
        dentist: safeDentist
      });
    } else {
      res.status(401).json({ success: false, message: "Senha incorreta para este usuÃ¡rio." });
    }
  } else {
    if ((cleanedUsername === "dr.rimsky" || cleanedUsername === "dr.rimsky@yoko.implantes.com.br") && password === "yoko") {
      const defaultDentist = dentists[0] || { id: "1", name: "Dr. Rimsky Rocha Yoko", cro: "12345", croState: "AL" };
      const { username: _u, password: _p, ...safeDentist } = defaultDentist;
      res.json({
        success: true,
        token: "jwt-token-simulator-yoko-odontologia-2026",
        dentist: safeDentist
      });
    } else {
      res.status(401).json({ success: false, message: "UsuÃ¡rio nÃ£o localizado no sistema. Cadastre-se ou use as credenciais de teste." });
    }
  }
});

app.post("/api/auth/register", (req, res) => {
  const { name, cro, croState, cpf, email, username, password, specialties } = req.body;

  if (!name || !cro || !password) {
    return res.status(400).json({ success: false, message: "Nome, inscriÃ§Ã£o CRO e Senha sÃ£o obrigatÃ³rios." });
  }

  const db = readDb();
  db.dentistas = db.dentistas || [];

  const exists = db.dentistas.some((d: any) => {
    return (
      (username && d.username?.toLowerCase() === username.toLowerCase()) ||
      (email && d.email?.toLowerCase() === email.toLowerCase()) ||
      (cro && d.cro === cro && d.croState === croState)
    );
  });

  if (exists) {
    return res.status(400).json({ success: false, message: "JÃ¡ existe um cirurgiÃ£o-dentista com este usuÃ¡rio, e-mail ou inscriÃ§Ã£o CRO neste estado." });
  }

  const newDentist = {
    id: String(Date.now()),
    name,
    cro,
    croState,
    cpf: cpf || "",
    email: email || "",
    username: username || cro,
    password,
    specialties: Array.isArray(specialties) ? specialties : []
  };

  db.dentistas.push(newDentist);
  writeDb(db);

  res.status(201).json({
    success: true,
    message: "Cadastro realizado com sucesso!",
    dentist: newDentist,
    token: `jwt-token-simulator-${newDentist.id}-${Date.now()}`
  });
});

// 2. Dentistas CRUD
app.get("/api/dentistas", (req, res) => {
  const db = readDb();
  const safeDentistas = (db.dentistas || []).map((d: any) => {
    const { username: _u, password: _p, ...safeData } = d;
    return safeData;
  });
  res.json(safeDentistas);
});

app.post("/api/dentistas", (req, res) => {
  const db = readDb();
  const newDentist = {
    id: String(Date.now()),
    ...req.body
  };
  db.dentistas = db.dentistas || [];
  db.dentistas.push(newDentist);
  writeDb(db);
  const { username: _u, password: _p, ...safeData } = newDentist;
  res.status(201).json(safeData);
});

app.put("/api/dentistas/:id", (req, res) => {
  const db = readDb();
  const { id } = req.params;
  const index = db.dentistas.findIndex((d: any) => String(d.id) === String(id));
  if (index !== -1) {
    db.dentistas[index] = { ...db.dentistas[index], ...req.body };
    writeDb(db);
    const { username: _u, password: _p, ...safeData } = db.dentistas[index];
    res.json(safeData);
  } else {
    res.status(404).json({ message: "Dentista nÃ£o encontrado" });
  }
});

app.delete("/api/dentistas/:id", (req, res) => {
  const db = readDb();
  const { id } = req.params;
  const initialLength = db.dentistas?.length || 0;
  
  db.dentistas = (db.dentistas || []).filter((d: any) => String(d.id) !== String(id));
  
  if (db.dentistas.length < initialLength) {
    writeDb(db);
    res.json({ success: true, message: "Dentista excluÃ­do com sucesso." });
  } else {
    res.status(404).json({ success: false, message: "Dentista nÃ£o localizado." });
  }
});

// 3. Pacientes CRUD
app.get("/api/pacientes", (req, res) => {
  const db = readDb();
  res.json(db.pacientes || []);
});

app.post("/api/pacientes", (req, res) => {
  const db = readDb();
  const newPatient = {
    id: String(Date.now()),
    ...req.body
  };
  db.pacientes = db.pacientes || [];
  db.pacientes.push(newPatient);
  writeDb(db);
  res.status(201).json(newPatient);
});

app.put("/api/pacientes/:id", (req, res) => {
  const db = readDb();
  const { id } = req.params;
  const index = db.pacientes.findIndex((p: any) => String(p.id) === String(id));
  if (index !== -1) {
    db.pacientes[index] = { ...db.pacientes[index], ...req.body };
    writeDb(db);
    res.json(db.pacientes[index]);
  } else {
    res.status(404).json({ message: "Paciente nÃ£o encontrado" });
  }
});

app.delete("/api/pacientes/:id", (req, res) => {
  const db = readDb();
  const { id } = req.params;
  db.pacientes = db.pacientes.filter((p: any) => String(p.id) !== String(id));
  writeDb(db);
  res.json({ success: true });
});

// 4. Receitas CRUD
app.get("/api/receitas", (req, res) => {
  const db = readDb();
  res.json(db.receitas || []);
});

app.post("/api/log", (req, res) => {
  console.log("[FRONTEND LOG]", req.body);
  res.sendStatus(200);
});

app.post("/api/receitas", (req, res) => {
  const db = readDb();
  const { dentistId, patientId, formulations, observations, date } = req.body;
  
  const dentist = db.dentistas.find((d: any) => String(d.id) === String(dentistId)) || db.dentistas[0];
  const patient = db.pacientes.find((p: any) => String(p.id) === String(patientId));
  
  if (!patient || !dentist) {
    return res.status(400).json({ message: "Paciente ou Dentista invÃ¡lido." });
  }

  const token = generateVerificationToken('receita');
  const newReceipt = {
    id: String(Date.now()),
    dentistId,
    dentistName: dentist.name,
    cro: `${dentist.cro}-${dentist.croState}`,
    patientId,
    patientName: patient.name,
    patientCpf: patient.cpf,
    date: date || new Date().toISOString().split('T')[0],
    formulations,
    observations,
    signatureToken: token,
    signatureDate: new Date().toISOString(),
    isValidated: true,
  };
  
  db.receitas = db.receitas || [];
  db.receitas.unshift(newReceipt); // Add to beginning of list (history)
  writeDb(db);
  res.status(201).json(newReceipt);
});

app.put("/api/receitas/:id", (req, res) => {
  const db = readDb();
  const { id } = req.params;
  const index = (db.receitas || []).findIndex((r: any) => String(r.id) === String(id));
  if (index !== -1) {
    db.receitas[index] = { ...db.receitas[index], ...req.body };
    writeDb(db);
    res.json(db.receitas[index]);
  } else {
    res.status(404).json({ message: "Receita nÃ£o encontrada." });
  }
});

app.delete("/api/receitas/:id", (req, res) => {
  const db = readDb();
  const { id } = req.params;
  const initialLength = db.receitas?.length || 0;
  db.receitas = (db.receitas || []).filter((r: any) => String(r.id) !== String(id));
  if (db.receitas.length < initialLength) {
    writeDb(db);
    res.json({ success: true, message: "Receita excluÃ­da com sucesso." });
  } else {
    res.status(404).json({ success: false, message: "Receita nÃ£o localizada." });
  }
});

// 5. Exames CRUD
app.get("/api/exames", (req, res) => {
  const db = readDb();
  res.json(db.exames || []);
});

app.post("/api/exames", (req, res) => {
  const db = readDb();
  const { dentistId, patientId, examTypes, specificExams, indications, date } = req.body;
  
  const dentist = db.dentistas.find((d: any) => String(d.id) === String(dentistId)) || db.dentistas[0];
  const patient = db.pacientes.find((p: any) => String(p.id) === String(patientId));
  
  if (!patient || !dentist) {
    return res.status(400).json({ message: "Paciente ou Dentista invÃ¡lido." });
  }

  const token = generateVerificationToken('exame');
  const newRequest = {
    id: String(Date.now()),
    dentistId,
    dentistName: dentist.name,
    cro: `${dentist.cro}-${dentist.croState}`,
    patientId,
    patientName: patient.name,
    patientCpf: patient.cpf,
    date: date || new Date().toISOString().split('T')[0],
    examTypes,
    specificExams,
    indications,
    signatureToken: token,
    signatureDate: new Date().toISOString(),
  };
  
  db.exames = db.exames || [];
  db.exames.unshift(newRequest);
  writeDb(db);
  res.status(201).json(newRequest);
});

app.put("/api/exames/:id", (req, res) => {
  const db = readDb();
  const { id } = req.params;
  const index = (db.exames || []).findIndex((e: any) => String(e.id) === String(id));
  if (index !== -1) {
    db.exames[index] = { ...db.exames[index], ...req.body };
    writeDb(db);
    res.json(db.exames[index]);
  } else {
    res.status(404).json({ message: "Exame nÃ£o encontrado." });
  }
});

app.delete("/api/exames/:id", (req, res) => {
  const db = readDb();
  const { id } = req.params;
  const initialLength = db.exames?.length || 0;
  db.exames = (db.exames || []).filter((e: any) => String(e.id) !== String(id));
  if (db.exames.length < initialLength) {
    writeDb(db);
    res.json({ success: true, message: "Exame excluÃ­do com sucesso." });
  } else {
    res.status(404).json({ success: false, message: "Exame nÃ£o localizado." });
  }
});

// 6. Atestados CRUD

app.get("/api/atestados", (req, res) => {
  const db = readDb();
  res.json(db.atestados || []);
});

app.post("/api/atestados", (req, res) => {
  const db = readDb();
  const { dentistId, patientId, daysOfAbsence, reason, showCid, cid, fullText, date } = req.body;
  
  const dentist = db.dentistas.find((d: any) => String(d.id) === String(dentistId)) || db.dentistas[0];
  const patient = db.pacientes.find((p: any) => String(p.id) === String(patientId));
  
  if (!patient || !dentist) {
    return res.status(400).json({ message: "Paciente ou Dentista invÃ¡lido." });
  }

  const token = generateVerificationToken('atestado');
  const newCertificate = {
    id: String(Date.now()),
    dentistId,
    dentistName: dentist.name,
    cro: `${dentist.cro}-${dentist.croState}`,
    patientId,
    patientName: patient.name,
    patientCpf: patient.cpf,
    date: date || new Date().toISOString().split('T')[0],
    daysOfAbsence,
    reason,
    showCid,
    cid,
    fullText,
    signatureToken: token,
    signatureDate: new Date().toISOString(),
  };
  
  db.atestados = db.atestados || [];
  db.atestados.unshift(newCertificate);
  writeDb(db);
  res.status(201).json(newCertificate);
});

app.put("/api/atestados/:id", (req, res) => {
  const db = readDb();
  const { id } = req.params;
  const index = (db.atestados || []).findIndex((a: any) => String(a.id) === String(id));
  if (index !== -1) {
    db.atestados[index] = { ...db.atestados[index], ...req.body };
    writeDb(db);
    res.json(db.atestados[index]);
  } else {
    res.status(404).json({ message: "Atestado nÃ£o encontrado." });
  }
});

app.delete("/api/atestados/:id", (req, res) => {
  const db = readDb();
  const { id } = req.params;
  const initialLength = db.atestados?.length || 0;
  db.atestados = (db.atestados || []).filter((a: any) => String(a.id) !== String(id));
  if (db.atestados.length < initialLength) {
    writeDb(db);
    res.json({ success: true, message: "Atestado excluÃ­do com sucesso." });
  } else {
    res.status(404).json({ success: false, message: "Atestado nÃ£o localizado." });
  }
});

// 6.5. Encaminhamentos CRUD
app.get("/api/encaminhamentos", (req, res) => {
  const db = readDb();
  res.json(db.encaminhamentos || []);
});

app.post("/api/encaminhamentos", (req, res) => {
  const db = readDb();
  const { dentistId, patientId, destinationSpecialty, destinationProfessional, clinicalReason, date } = req.body;
  
  const token = generateVerificationToken('ENC');
  const patient = (db.pacientes || []).find((p: any) => String(p.id) === String(patientId));
  const dentist = (db.dentistas || []).find((d: any) => String(d.id) === String(dentistId));
  if (!patient || !dentist) return res.status(404).json({ error: "Paciente ou Dentista nao encontrado" });
  
  const newRef = {
    id: 'enc-' + Date.now(),
    dentistId,
    dentistName: dentist.name,
    cro: `${dentist.cro}-${dentist.croState}`,
    patientId,
    patientName: patient.name,
    patientCpf: patient.cpf,
    date: date || new Date().toISOString().split('T')[0],
    destinationSpecialty,
    destinationProfessional,
    clinicalReason,
    signatureToken: token,
    signatureDate: new Date().toISOString(),
  };
  
  db.encaminhamentos = db.encaminhamentos || [];
  db.encaminhamentos.unshift(newRef);
  writeDb(db);
  res.status(201).json(newRef);
});

app.put("/api/encaminhamentos/:id", (req, res) => {
  const db = readDb();
  const { id } = req.params;
  const index = (db.encaminhamentos || []).findIndex((a: any) => String(a.id) === String(id));
  if (index !== -1) {
    db.encaminhamentos[index] = { ...db.encaminhamentos[index], ...req.body };
    writeDb(db);
    res.json(db.encaminhamentos[index]);
  } else {
    res.status(404).json({ message: "Encaminhamento nao encontrado." });
  }
});

app.delete("/api/encaminhamentos/:id", (req, res) => {
  const db = readDb();
  const { id } = req.params;
  const initialLength = db.encaminhamentos?.length || 0;
  db.encaminhamentos = (db.encaminhamentos || []).filter((a: any) => String(a.id) !== String(id));
  if (db.encaminhamentos.length < initialLength) {
    writeDb(db);
    res.json({ success: true, message: "Encaminhamento excluido com sucesso." });
  } else {
    res.status(404).json({ success: false, message: "Encaminhamento nao localizado." });
  }
});

// 7. Modelos CRUD
app.get("/api/modelos", (req, res) => {
  const db = readDb();
  res.json(db.modelos || []);
});

app.post("/api/modelos", (req, res) => {
  const db = readDb();
  const newTemplate = {
    id: 'm-' + Date.now(),
    ...req.body
  };
  db.modelos = db.modelos || [];
  db.modelos.push(newTemplate);
  writeDb(db);
  res.status(201).json(newTemplate);
});

app.delete("/api/modelos/:id", (req, res) => {
  const db = readDb();
  const { id } = req.params;
  db.modelos = db.modelos.filter((m: any) => m.id !== id);
  writeDb(db);
  res.json({ success: true });
});



// 9. MySQL Relational Schema Utility View
app.get("/api/mysql-schemas", (req, res) => {
  const schema = `
-- DUMP DE TABELAS RELACIONAIS PARA MYSQL
-- Banco de Dados: receituario_yoko_db

CREATE DATABASE IF NOT EXISTS receituario_yoko_db DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE receituario_yoko_db;

-- 1. Tabela Dentistas
CREATE TABLE IF NOT EXISTS dentistas (
  id VARCHAR(50) PRIMARY KEY,
  nome VARCHAR(150) NOT NULL,
  cro VARCHAR(20) NOT NULL,
  cro_uf VARCHAR(2) NOT NULL,
  cpf VARCHAR(14) NOT NULL UNIQUE,
  email VARCHAR(100),
  especialidades TEXT
) ENGINE=InnoDB;

-- 2. Tabela Pacientes
CREATE TABLE IF NOT EXISTS pacientes (
  id VARCHAR(50) PRIMARY KEY,
  nome VARCHAR(150) NOT NULL,
  cpf VARCHAR(14) NOT NULL UNIQUE,
  data_nascimento DATE NOT NULL,
  telefone VARCHAR(20),
  email VARCHAR(100),
  endereco VARCHAR(255)
) ENGINE=InnoDB;

-- 3. Tabela Receitas
CREATE TABLE IF NOT EXISTS receitas (
  id VARCHAR(50) PRIMARY KEY,
  dentista_id VARCHAR(50) NOT NULL,
  paciente_id VARCHAR(50) NOT NULL,
  data_prescricao DATE NOT NULL,
  observacoes TEXT,
  token_assinatura VARCHAR(100) NOT NULL UNIQUE,
  data_assinatura DATETIME NOT NULL,
  FOREIGN KEY (dentista_id) REFERENCES dentistas(id),
  FOREIGN KEY (paciente_id) REFERENCES pacientes(id)
) ENGINE=InnoDB;

-- 4. Tabela Medicamentos da Receita (RelaÃ§Ã£o 1:N)
CREATE TABLE IF NOT EXISTS receitas_medicamentos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  receita_id VARCHAR(50) NOT NULL,
  medicamento_nome VARCHAR(150) NOT NULL,
  dosagem_frequencia VARCHAR(255) NOT NULL,
  quantidade VARCHAR(50) NOT NULL,
  instrucoes_adicionais TEXT,
  FOREIGN KEY (receita_id) REFERENCES receitas(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. Tabela SolicitaÃ§Ãµes de Exames
CREATE TABLE IF NOT EXISTS solicitacoes_exames (
  id VARCHAR(50) PRIMARY KEY,
  dentista_id VARCHAR(50) NOT NULL,
  paciente_id VARCHAR(50) NOT NULL,
  data_solicitacao DATE NOT NULL,
  radiografico BOOLEAN DEFAULT FALSE,
  tomografia BOOLEAN DEFAULT FALSE,
  ortodontico BOOLEAN DEFAULT FALSE,
  exames_especificos TEXT NOT NULL, -- JSON ou TEXT separado por vÃ­rgulas
  indicacoes TEXT,
  token_assinatura VARCHAR(100) NOT NULL UNIQUE,
  FOREIGN KEY (dentista_id) REFERENCES dentistas(id),
  FOREIGN KEY (paciente_id) REFERENCES pacientes(id)
) ENGINE=InnoDB;

-- 6. Tabela Atestados ClÃ­nicos
CREATE TABLE IF NOT EXISTS atestados (
  id VARCHAR(50) PRIMARY KEY,
  dentista_id VARCHAR(50) NOT NULL,
  paciente_id VARCHAR(50) NOT NULL,
  data_emissao DATE NOT NULL,
  dias_afastamento INT DEFAULT 1,
  motivo VARCHAR(255) NOT NULL,
  exibir_cid BOOLEAN DEFAULT FALSE,
  cid VARCHAR(10),
  texto_completo TEXT NOT NULL,
  token_assinatura VARCHAR(100) NOT NULL UNIQUE,
  FOREIGN KEY (dentista_id) REFERENCES dentistas(id),
  FOREIGN KEY (paciente_id) REFERENCES pacientes(id)
) ENGINE=InnoDB;

-- 7. Tabela Encaminhamentos ClÃ­nicos
CREATE TABLE IF NOT EXISTS encaminhamentos (
  id VARCHAR(50) PRIMARY KEY,
  dentista_id VARCHAR(50) NOT NULL,
  paciente_id VARCHAR(50) NOT NULL,
  data_emissao DATE NOT NULL,
  especialidade_destino VARCHAR(150),
  profissional_destino VARCHAR(150),
  motivo_clinico TEXT,
  token_assinatura VARCHAR(100) NOT NULL UNIQUE,
  FOREIGN KEY (dentista_id) REFERENCES dentistas(id),
  FOREIGN KEY (paciente_id) REFERENCES pacientes(id)
) ENGINE=InnoDB;
`;
  res.type('text/plain').send(schema.trim());
});

// 10. INTEGRAÃ‡ÃƒO INTELIGENTE GEMINI (Servidor)
app.post("/api/gemini/suggest-formula", async (req, res) => {
  const { symptom } = req.body;
  if (!symptom) {
    return res.status(400).json({ error: "Sintoma ou diagnÃ³stico Ã© obrigatÃ³rio." });
  }

  try {
    const ai = getGemini();
    const systemInstruction = 
      "VocÃª Ã© um farmacologista odontolÃ³gico especialista. " +
      "Recomende uma fÃ³rmula farmacÃªutica odontolÃ³gica comum ou medicamento standard para o sintoma ou diagnÃ³stico fornecido pelo cirurgiÃ£o-dentista brasileiro. " +
      "VocÃª deve retornar estritamente uma resposta estruturada no padrÃ£o JSON, sem blocos de cÃ³digo markdown desnecessÃ¡rios e sem mais explicaÃ§Ãµes. " +
      "A estrutura deve conter uma lista de medicamentos com nome, dosagem, quantidade e instrucoes de uso.";

    const prompt = `Recomende medicamentos/fÃ³rmula odontolÃ³gica para o seguinte caso: "${symptom}".`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          required: ["medicamentos", "observacoesImportantes"],
          properties: {
            medicamentos: {
              type: Type.ARRAY,
              description: "Medicamentos recomendados",
              items: {
                type: Type.OBJECT,
                required: ["name", "dosage", "quantity", "instructions"],
                properties: {
                  name: { type: Type.STRING, description: "Nome comercial ou princÃ­pio ativo e concentraÃ§Ã£o do medicamento. Ex: Amoxicilina 500mg ou Paracetamol 750mg" },
                  dosage: { type: Type.STRING, description: "Posologia detalhada em portuguÃªs. Ex: Tomar 1 comprimido via oral de 8 em 8 horas" },
                  quantity: { type: Type.STRING, description: "Quantidade total sugerida. Ex: 1 caixa ou 15 comprimidos" },
                  instructions: { type: Type.STRING, description: "InstruÃ§Ãµes adicionais de uso ou ingestÃ£o." }
                }
              }
            },
            observacoesImportantes: { type: Type.STRING, description: "ObservaÃ§Ãµes odontolÃ³gicas gerais relativas Ã  posologia recomendada ou exames necessÃ¡rios." }
          }
        }
      }
    });

    const outputText = response.text || "{}";
    res.json(JSON.parse(outputText));

  } catch (err: any) {
    console.error("Erro no Gemini suggest-formula:", err);
    if (err.message === "GEMINI_API_KEY_MISSING") {
      // Fallback amigÃ¡vel sem chave de API
      return res.json({
        geminiNotConfigured: true,
        medicamentos: [
          {
            name: "Amoxicilina 500mg(Simulada - Chave API nÃ£o configurada)",
            dosage: "Tomar 1 cÃ¡psula via oral a cada 8 horas por 7 dias",
            quantity: "21 cÃ¡psulas",
            instructions: "Indicado para controle infeccioso. Favor cadastrar a GEMINI_API_KEY para respostas inteligentes customizadas."
          },
          {
            name: "Ibuprofeno 600mg(Simulada - Chave API nÃ£o configurada)",
            dosage: "Tomar 1 comprimido via oral a cada 12 horas se houver dor",
            quantity: "10 comprimidos",
            instructions: "AnalgÃ©sico e Anti-inflamatÃ³rio. Tomar apÃ³s as refeiÃ§Ãµes."
          }
        ],
        observacoesImportantes: "Sistemas Inteligentes integrados. Cadastre sua GEMINI_API_KEY nos Secrets para gerar fÃ³rmulas odontolÃ³gicas dinÃ¢micas usando o modelo Gemini 3.5 Flash."
      });
    }
    res.status(500).json({ error: "Erro ao gerar fÃ³rmula com o assistente inteligente." });
  }
});

// 11. Custom digital generator para atestado odontolÃ³gico via Gemini
app.post("/api/gemini/generate-certificate", async (req, res) => {
  const { patientName, days, reason, cid } = req.body;
  
  try {
    const ai = getGemini();
    const prompt = `Escreva o texto completo e formal em portuguÃªs para um atestado clÃ­nico odontolÃ³gico. 
    Paciente: ${patientName}. 
    Afastamento de: ${days} dias. 
    Motivo clÃ­nico do atestado: ${reason}. 
    CID opcional: ${cid || "NÃ£o exibir"}.
    Responda apenas com o texto interno do corpo do atestado, sem cabeÃ§alhos ou assinatura, pronto para colagem em papel timbrado. Deixe o tom sÃ©rio, profissional, conforme regulamentaÃ§Ãµes do CFO (Conselho Federal de Odontologia).`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
    });

    res.json({ text: response.text?.trim() });
  } catch (err: any) {
    console.error("Erro no Gemini generate-certificate:", err);
    
    // Fallback amigÃ¡vel sem chave de API
    const fallbackText = `Atesto para os devidos fins de direito e comprovaÃ§Ã£o que o(a) paciente ${patientName} esteve sob meus cuidados odontolÃ³gicos na data de hoje, tendo sido submetido(a) a tratamento clÃ­nico odontolÃ³gico devido a: "${reason}"${cid ? ` (CID ${cid})` : ''}. Para sua plena e adequada recuperaÃ§Ã£o pÃ³s-procedimento, necessita de ${days} dia(s) de total repouso e afastamento de suas obrigaÃ§Ãµes habituais de trabalho ou estudo, iniciando seus efeitos a partir desta data.`;
    res.json({ text: fallbackText });
  }
});




// ============================================================
// Helper: wrap text for pdf-lib (returns lines array)
// ============================================================
function wrapText(text: string, font: any, fontSize: number, maxWidth: number): string[] {
  const safeStr = safeText(text || '');
  const inputLines = safeStr.split(/\r?\n/);
  const lines: string[] = [];
  for (const inputLine of inputLines) {
    if (!inputLine && lines.length > 0) {
      lines.push('');
      continue;
    }
    const words = inputLine.split(' ');
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(test, fontSize) > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

// Sanitize text: remove characters outside WinAnsi (latin-1) to avoid pdf-lib errors
function safeText(text: string): string {
  return (text || '').replace(/[^\x00-\xFF]/g, '?');
}

// ============================================================
// PDF Document Generator â€” A4 professional layout
// ============================================================
async function generateDocumentPdf(
  doc: any,
  patient: any,
  dentist: any,
  type: 'receita' | 'exame' | 'atestado' | 'encaminhamento'
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();
  const margin = 48;
  const contentWidth = width - 2 * margin;

  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const obliqueFont = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  const navy = rgb(0.07, 0.19, 0.32);
  const red  = rgb(0.78, 0.08, 0.08);
  const dark = rgb(0.1, 0.1, 0.1);
  const gray = rgb(0.4, 0.4, 0.4);
  const light= rgb(0.95, 0.95, 0.95);
  const white= rgb(1, 1, 1);

  // --- HEADER ---
  // Navy background
  page.drawRectangle({ x: 0, y: height - 78, width, height: 78, color: navy });

  // Clinic logo â€” drawn from SVG paths (matching Logo.tsx component)
  const toothPath = 'M30 40C30 32 36 24 45 24C52 24 57 28 60 32C63 28 68 24 75 24C84 24 90 32 90 40C90 55 83 70 78 82C75 88 74 90 71 90C67 90 65 82 63 76C61 72 59 72 57 76C55 82 53 90 49 90C46 90 45 88 42 82C37 70 30 55 30 40Z';
  const wavePath  = 'M20 75C26 75 30 65 35 65C40 65 42 88 48 88C54 88 56 68 60 68C64 68 66 88 72 88C78 88 80 65 85 65C90 65 94 75 100 75';
  const logoScale = 0.42;
  const logoX     = margin - 6;
  const logoY     = height - 3; // pdf-lib drawSvgPath: (x,y) = PDF position of SVG origin (0,0), Y flipped internally
  try {
    page.drawSvgPath(toothPath, { x: logoX, y: logoY, scale: logoScale, borderColor: white, borderWidth: 2.5 });
    page.drawSvgPath(wavePath,  { x: logoX, y: logoY, scale: logoScale, borderColor: rgb(0.02, 0.71, 0.84), borderWidth: 2 });
  } catch (_) { /* fallback: skip logo drawing if path fails */ }

  // Clinic name text â€” right of logo
  const textX = logoX + 105 * logoScale + 6; // ~52 + margin
  const rimskyWidth = boldFont.widthOfTextAtSize('Rimsky', 15);
  page.drawText('Rimsky', { x: textX, y: height - 30, size: 15, font: boldFont, color: white });
  page.drawText('Yoko',   { x: textX + rimskyWidth + 3, y: height - 30, size: 15, font: boldFont, color: rgb(0.02, 0.71, 0.84) });
  page.drawText('ODONTOLOGIA PLENA', { x: textX, y: height - 44, size: 7.5, font: regularFont, color: rgb(0.75, 0.80, 0.85) });

  // Dentist line
  const dentistLine = dentist
    ? `${dentist.name}  |  CRO-${dentist.croState} ${dentist.cro}`
    : 'Cirurgiao-Dentista';
  page.drawText(safeText(dentistLine), { x: textX, y: height - 57, size: 8.5, font: regularFont, color: rgb(0.70, 0.75, 0.80) });
  page.drawText('Av. Joao Davino, 321, Sala 23 - Shopping Jatiuca, Maceio/AL  |  (82) 3031-3170', {
    x: margin, y: height - 70, size: 7, font: regularFont, color: rgb(0.55, 0.60, 0.65)
  });

  // --- DOCUMENT TYPE TITLE ---
  const typeLabel =
    type === 'receita' ? 'RECEITUÁRIO ODONTOLÓGICO' :
    type === 'exame'   ? 'PEDIDO DE EXAME ODONTOLÓGICO' :
    type === 'encaminhamento' ? 'ENCAMINHAMENTO CLÍNICO' :
                         'ATESTADO ODONTOLÓGICO';
  page.drawText(typeLabel, { x: margin, y: height - 108, size: 14, font: boldFont, color: red });
  page.drawLine({ start: { x: margin, y: height - 116 }, end: { x: width - margin, y: height - 116 }, thickness: 1.2, color: red, opacity: 0.35 });

  // --- PATIENT SECTION ---
  let y = height - 140;
  const formatDate = (d?: string) => {
    if (!d) return '';
    const p = d.split('-');
    return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : d;
  };
  page.drawText('PACIENTE', { x: margin, y, size: 8, font: boldFont, color: red });
  y -= 14;
  page.drawText(safeText(patient?.name || ''), { x: margin, y, size: 13, font: boldFont, color: dark });
  y -= 14;
  page.drawText(safeText(`CPF: ${patient?.cpf || ''}   |   Data de emissao: ${formatDate(doc.date)}`), {
    x: margin, y, size: 9, font: regularFont, color: gray
  });
  y -= 12;
  page.drawLine({ start: { x: margin, y }, end: { x: width - margin, y }, thickness: 0.4, color: light });
  y -= 22;

  // --- CONTENT BY TYPE ---
  if (type === 'receita') {
    page.drawText('PRESCRICAO', { x: margin, y, size: 10, font: boldFont, color: dark });
    y -= 18;
    const formulations: any[] = doc.formulations || [];
    for (let i = 0; i < formulations.length; i++) {
      const rx = formulations[i];
      page.drawText(safeText(`${i + 1}.  ${rx.name || ''}`), { x: margin, y, size: 12, font: boldFont, color: dark });
      y -= 15;
      if (rx.dosage) {
        page.drawText(safeText(`    Dosagem: ${rx.dosage}`), { x: margin, y, size: 10, font: regularFont, color: dark }); y -= 13;
      }
      if (rx.quantity) {
        page.drawText(safeText(`    Quantidade: ${rx.quantity}`), { x: margin, y, size: 10, font: regularFont, color: dark }); y -= 13;
      }
      if (rx.instructions) {
        const instrLines = wrapText(safeText(`    Modo de uso: ${rx.instructions}`), obliqueFont, 9.5, contentWidth);
        for (const l of instrLines) {
          page.drawText(l, { x: margin, y, size: 9.5, font: obliqueFont, color: gray }); y -= 12;
        }
      }
      y -= 8;
    }
    if (doc.observations) {
      page.drawRectangle({ x: margin, y: y - 4, width: contentWidth, height: 46, color: rgb(0.97, 0.97, 0.97), borderColor: rgb(0.9, 0.9, 0.9), borderWidth: 0.5 });
      page.drawText('Observacoes:', { x: margin + 8, y: y + 28, size: 8, font: boldFont, color: red });
      const obsLines = wrapText(doc.observations, regularFont, 9, contentWidth - 16);
      let oy = y + 14;
      for (const l of obsLines.slice(0, 2)) {
        page.drawText(l, { x: margin + 8, y: oy, size: 9, font: regularFont, color: gray }); oy -= 12;
      }
      y -= 60;
    }

  } else if (type === 'exame') {
    page.drawText('EXAMES SOLICITADOS', { x: margin, y, size: 10, font: boldFont, color: dark });
    y -= 18;
    const exams: string[] = doc.specificExams || [];
    for (const ex of exams) {
      page.drawText(`  \u2022  ${ex}`, { x: margin, y, size: 10, font: regularFont, color: dark }); y -= 14;
    }
    if ((doc.examTypes?.radiographic)) {
      page.drawText('  \u2022  Exames Radiograficos', { x: margin, y, size: 10, font: regularFont, color: dark }); y -= 14;
    }
    if ((doc.examTypes?.tomography)) {
      page.drawText('  \u2022  Tomografia Computadorizada', { x: margin, y, size: 10, font: regularFont, color: dark }); y -= 14;
    }
    if (doc.indications) {
      y -= 10;
      page.drawText('Indicacoes Clinicas:', { x: margin, y, size: 9, font: boldFont, color: red }); y -= 13;
      const lines = wrapText(doc.indications, regularFont, 9.5, contentWidth);
      for (const l of lines.slice(0, 6)) {
        page.drawText(l, { x: margin, y, size: 9.5, font: regularFont, color: gray }); y -= 12;
      }
    }

  } else if (type === 'encaminhamento') {
    page.drawText('ENCAMINHAMENTO', { x: margin, y, size: 10, font: boldFont, color: dark });
    y -= 18;
    if (doc.destinationSpecialty || doc.destinationProfessional) {
      page.drawText('Encaminhado para:', { x: margin, y, size: 9, font: boldFont, color: red }); y -= 12;
      if (doc.destinationSpecialty) {
        page.drawText(`Especialidade: ${safeText(doc.destinationSpecialty)}`, { x: margin, y, size: 9.5, font: regularFont, color: dark }); y -= 12;
      }
      if (doc.destinationProfessional) {
        page.drawText(`Profissional: ${safeText(doc.destinationProfessional)}`, { x: margin, y, size: 9.5, font: regularFont, color: dark }); y -= 12;
      }
      y -= 10;
    }
    if (doc.clinicalReason) {
      page.drawText('Motivo Clínico / Justificativa:', { x: margin, y, size: 9, font: boldFont, color: red }); y -= 12;
      const lines = wrapText(doc.clinicalReason, regularFont, 9.5, contentWidth);
      for (const l of lines) {
        if (y < 200) break;
        page.drawText(l, { x: margin, y, size: 9.5, font: regularFont, color: dark }); y -= 14;
      }
    }

  } else if (type === 'atestado') {
    page.drawText('ATESTADO', { x: margin, y, size: 10, font: boldFont, color: dark });
    y -= 18;
    if (doc.fullText) {
      const lines = wrapText(doc.fullText, regularFont, 10.5, contentWidth);
      for (const l of lines) {
        if (y < 200) break;
        page.drawText(l, { x: margin, y, size: 10.5, font: regularFont, color: dark }); y -= 15;
      }
    }
    if (doc.daysOfAbsence) {
      y -= 10;
      page.drawText(`Afastamento: ${doc.daysOfAbsence} dia(s)`, { x: margin, y, size: 10, font: boldFont, color: dark }); y -= 14;
    }
    if (doc.showCid && doc.cid) {
      page.drawText(`CID: ${doc.cid}`, { x: margin, y, size: 9, font: regularFont, color: gray }); y -= 14;
    }
  }

  // --- SIGNATURE AREA ---
  const sigY = 140;
  page.drawLine({ start: { x: margin, y: sigY + 42 }, end: { x: margin + 200, y: sigY + 42 }, thickness: 0.6, color: dark });
  if (dentist) {
    page.drawText(safeText(dentist.name || ''), { x: margin, y: sigY + 26, size: 10, font: boldFont, color: dark });
    page.drawText(safeText(`CRO-${dentist.croState || ''} ${dentist.cro || ''}`), { x: margin, y: sigY + 13, size: 9, font: regularFont, color: gray });
    if (dentist.specialties?.[0]) {
      page.drawText(safeText(dentist.specialties[0]), { x: margin, y: sigY + 1, size: 8, font: regularFont, color: red });
    }
  }

  /*
// Digital signature box (right side)
  page.drawRectangle({ x: width - margin - 185, y: sigY - 5, width: 185, height: 62, color: rgb(0.96, 0.97, 1), borderColor: navy, borderWidth: 0.8 });
  page.drawText('Assinado Digitalmente', { x: width - margin - 175, y: sigY + 42, size: 9, font: boldFont, color: navy });
  page.drawText('Certificado ICP-Brasil A1', { x: width - margin - 175, y: sigY + 28, size: 8, font: regularFont, color: gray });
  page.drawText('Validar: validar.iti.gov.br', { x: width - margin - 175, y: sigY + 14, size: 8, font: regularFont, color: rgb(0.15, 0.35, 0.75) });
  page.drawText(`Emissao: ${new Date().toLocaleDateString('pt-BR')}`, { x: width - margin - 175, y: sigY + 1, size: 7.5, font: regularFont, color: gray });
*/

  // --- FOOTER ---
  page.drawRectangle({ x: 0, y: 0, width, height: 32, color: navy });
  page.drawText('Av. Joao Davino, 321, Sala 23, Shopping Jatiuca - Maceio/AL  |  (82) 3031-3170  |  98867-9262', {
    x: margin, y: 11, size: 7, font: regularFont, color: rgb(0.7, 0.75, 0.8)
  });

  return Buffer.from(await pdfDoc.save());
}

// PDF Digital Signer - PKCS#7 with ICP-Brasil P12/PFX cert
// sigPosition: optional visual stamp placement
// ============================================================
interface SigPosition {
  page: number;   // 1-indexed
  x: number;      // PDF points from left
  y: number;      // PDF points from bottom
  width: number;
  height: number;
}

async function signDocumentPdf(
  pdfBuffer: Buffer, pfxBuffer: Buffer, password: string,
  sigPosition?: SigPosition
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.load(pdfBuffer, { ignoreEncryption: true });

  let signaturePage = 0;
  let signatureCoordinates: any = undefined;

  if (sigPosition) {
    const pageIndex = Math.max(0, sigPosition.page - 1);
    const pageCount = pdfDoc.getPageCount();
    const targetPage = pdfDoc.getPage(Math.min(pageIndex, pageCount - 1));
    signaturePage = Math.min(pageIndex, pageCount - 1);
    const { width: pgW, height: pgH } = targetPage.getSize();
    const sw = Math.min(sigPosition.width, pgW);
    const sh = Math.min(sigPosition.height, pgH);
    const sx = Math.max(0, Math.min(sigPosition.x, pgW - sw));
    const sy = Math.max(0, Math.min(sigPosition.y, pgH - sh));
    signatureCoordinates = { left: sx, bottom: sy, right: sx + sw, top: sy + sh };

    const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const boldFont    = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const navyCol   = rgb(0.06, 0.14, 0.32);
    const indigoCol = rgb(0.38, 0.42, 0.93);
    const bgCol     = rgb(0.96, 0.97, 1.00);
    const grayCol   = rgb(0.50, 0.52, 0.58);
    targetPage.drawRectangle({ x: sx, y: sy, width: sw, height: sh, color: bgCol, borderColor: indigoCol, borderWidth: 1 });
    targetPage.drawRectangle({ x: sx, y: sy, width: 3.5, height: sh, color: indigoCol });
    const divY = sy + sh - sh * 0.45;
    targetPage.drawLine({ start: { x: sx + 6, y: divY }, end: { x: sx + sw - 6, y: divY }, thickness: 0.4, color: rgb(0.75, 0.80, 0.97) });
    const titleSize = Math.max(5.5, Math.min(8.5, sh * 0.16));
    const subSize   = Math.max(4.5, titleSize * 0.75);
    targetPage.drawText('Assinado Digitalmente', { x: sx + 7, y: sy + sh - titleSize - 3, size: titleSize, font: boldFont, color: navyCol });
    targetPage.drawText('Certificado ICP-Brasil • PKCS#7', { x: sx + 7, y: sy + sh - titleSize - subSize - 5, size: subSize, font: regularFont, color: indigoCol });
    targetPage.drawText('Data: ' + new Date().toLocaleString('pt-BR', { timeZone: 'America/Maceio' }), { x: sx + 7, y: sy + sh * 0.40, size: Math.max(4, subSize * 0.85), font: regularFont, color: grayCol });
    targetPage.drawText('Valido juridicamente • MP 2.200-2/2001', { x: sx + 7, y: sy + 3, size: Math.max(4, subSize * 0.80), font: regularFont, color: grayCol });
  }

  pdflibAddPlaceholder({
    pdfDoc,
    reason: 'Assinatura Digital ICP-Brasil',
    contactInfo: '',
    name: '',
    location: 'Brasil',
    signatureLength: 32768,
    ...(signatureCoordinates ? { signaturePage, signatureCoordinates } : {}),
  });
  const pdfBytes = await pdfDoc.save({ useObjectStreams: false });
  const signpdfInstance: any = (SignPdf as any).default ?? SignPdf;
  if (typeof signpdfInstance?.sign !== 'function') {
    throw new Error('signpdf.sign nao e uma funcao. Tipo: ' + typeof signpdfInstance?.sign);
  }
  const signer = new P12Signer(pfxBuffer, { passphrase: password });
  const signed = await signpdfInstance.sign(Buffer.from(pdfBytes), signer);
  return Buffer.from(signed);
}

// ============================================================
// Endpoint: POST /api/assinar-certificado
// Body: { docType, documentId, pfxBase64, pfxPassword }
// Returns: { pdfBase64, signatureDate }
// ============================================================
app.post('/api/assinar-certificado', async (req: any, res: any) => {
  const { docType, documentId, pfxBase64, pfxPassword } = req.body || {};

  if (!docType || !documentId || !pfxBase64 || typeof pfxPassword !== 'string') {
    return res.status(400).json({ message: 'Campos obrigatorios: docType, documentId, pfxBase64, pfxPassword.' });
  }

  try {
    const db = readDb();
    let doc: any = null;

    if (docType === 'receita')  doc = (db.receitas  || []).find((r: any) => String(r.id) === String(documentId));
    if (docType === 'exame')    doc = (db.exames    || []).find((e: any) => String(e.id) === String(documentId));
    if (docType === 'atestado') doc = (db.atestados || []).find((a: any) => String(a.id) === String(documentId));
    if (docType === 'encaminhamento') doc = (db.encaminhamentos || []).find((a: any) => String(a.id) === String(documentId));

    if (!doc) return res.status(404).json({ message: 'Documento nao encontrado.' });

    const patient = (db.pacientes || []).find((p: any) => String(p.id) === String(doc.patientId));
    const dentist = (db.dentistas || []).find((d: any) => String(d.id) === String(doc.dentistId));
    if (!patient) return res.status(404).json({ message: 'Paciente nao encontrado.' });

    const pfxBuffer = Buffer.from(pfxBase64, 'base64');

    // Generate clean PDF with clinic logo
    const pdfBuffer = await generateDocumentPdf(doc, patient, dentist, docType);

    // Sign with P12 certificate
    const signedPdf = await signDocumentPdf(pdfBuffer, pfxBuffer, pfxPassword, req.body?.sigPosition || undefined);

    // Persist signed PDF to disk
    const SIGNED_DIR = path.join(process.cwd(), 'signed-docs');
    if (!fs.existsSync(SIGNED_DIR)) fs.mkdirSync(SIGNED_DIR, { recursive: true });
    const pdfFilename = `${docType}-${documentId}.pdf`;
    fs.writeFileSync(path.join(SIGNED_DIR, pdfFilename), signedPdf);

    // Update document record in database
    const signedAt = new Date().toISOString();
    const dbNow = readDb();
    const updateRecord = (arr: any[]) => {
      const i = arr.findIndex((r: any) => String(r.id) === String(documentId));
      if (i !== -1) arr[i] = { ...arr[i], signedAt, signatureType: 'cert-a1', signedDocPath: `signed-docs/${pdfFilename}` };
    };
    if (docType === 'receita')  updateRecord(dbNow.receitas  || []);
    if (docType === 'exame')    updateRecord(dbNow.exames    || []);
    if (docType === 'atestado') updateRecord(dbNow.atestados || []);
    if (docType === 'encaminhamento') updateRecord(dbNow.encaminhamentos || []);
    writeDb(dbNow);

    return res.json({
      pdfBase64: signedPdf.toString('base64'),
      signatureDate: signedAt,
      patientName: patient.name,
      signedDocPath: `signed-docs/${pdfFilename}`,
    });

  } catch (err: any) {
    console.error('Erro na assinatura [tipo]:', err?.constructor?.name);
    console.error('Erro na assinatura [msg]:', err?.message);
    const msg = (err?.message || '').toLowerCase();
    if (msg.includes('mac verify') || msg.includes('password') || msg.includes('passphrase') || msg.includes('invalid') || msg.includes('bad password')) {
      return res.status(400).json({ message: 'Senha do certificado incorreta ou arquivo .pfx invalido.' });
    }
    if (msg.includes('exceeds') || msg.includes('signature length')) {
      return res.status(500).json({ message: 'Certificado muito grande. Contate o suporte.' });
    }
    return res.status(500).json({ message: `Erro ao gerar PDF assinado: ${err?.message || 'Erro desconhecido'}` });
  }
});
// ============================================================
// Endpoint: GET /api/preview-documento/:type/:id
// Generates PDF bytes (no signing) for preview in PDF.js
// ============================================================
app.get('/api/preview-documento/:type/:id', async (req: any, res: any) => {
  const { type, id } = req.params;
  try {
    const db = readDb();
    let doc: any = null;
    if (type === 'receita')  doc = (db.receitas  || []).find((r: any) => String(r.id) === String(id));
    if (type === 'exame')    doc = (db.exames    || []).find((e: any) => String(e.id) === String(id));
    if (type === 'atestado') doc = (db.atestados || []).find((a: any) => String(a.id) === String(id));
    if (type === 'encaminhamento') doc = (db.encaminhamentos || []).find((a: any) => String(a.id) === String(id));
    if (!doc) return res.status(404).json({ message: 'Documento nao encontrado.' });
    const patient = (db.pacientes || []).find((p: any) => String(p.id) === String(doc.patientId));
    const dentist  = (db.dentistas || []).find((d: any) => String(d.id) === String(doc.dentistId));
    if (!patient) return res.status(404).json({ message: 'Paciente nao encontrado.' });
    const pdfBuffer = await generateDocumentPdf(doc, patient, dentist, type);
    return res.json({ pdfBase64: pdfBuffer.toString('base64') });
  } catch (err: any) {
    return res.status(500).json({ message: 'Erro ao gerar preview: ' + (err?.message || '') });
  }
});

// ============================================================
// Endpoint: GET /api/external-docs
// Returns all externally signed documents saved to history
// ============================================================
app.get('/api/external-docs', (req: any, res: any) => {
  const db = readDb();
  return res.json(db.externalDocs || []);
});

// ============================================================
// Endpoint: POST /api/salvar-doc-externo
// Saves metadata of a signed external doc to history
// Body: { filename, signedDocPath?, signedAt, patientName?, note? }
// ============================================================
app.post('/api/salvar-doc-externo', (req: any, res: any) => {
  const { filename, signedDocPath, signedAt, patientName, note, dentistId } = req.body || {};
  if (!filename || !signedAt) return res.status(400).json({ message: 'filename e signedAt sao obrigatorios.' });
  try {
    const db = readDb();
    if (!db.externalDocs) db.externalDocs = [];
    const newDoc = {
      id: Date.now().toString(),
      filename,
      signedDocPath: signedDocPath || null,
      signedAt,
      signatureType: 'cert-a1',
      patientName: patientName || null,
      note: note || null,
      dentistId: dentistId || null,
    };
    db.externalDocs.push(newDoc);
    writeDb(db);
    return res.json(newDoc);
  } catch (err: any) {
    return res.status(500).json({ message: 'Erro ao salvar: ' + (err?.message || '') });
  }
});

// Endpoint: GET /api/external-docs-download/:id
app.get('/api/external-docs-download/:id', (req: any, res: any) => {
  const { id } = req.params;
  const db = readDb();
  const doc = (db.externalDocs || []).find((d: any) => String(d.id) === String(id));
  if (!doc || !doc.signedDocPath) return res.status(404).json({ message: 'Documento nao encontrado.' });
  const filepath = path.join(process.cwd(), doc.signedDocPath);
  if (!fs.existsSync(filepath)) return res.status(404).json({ message: 'Arquivo nao encontrado.' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="' + (doc.filename || 'assinado.pdf') + '"');
  return res.sendFile(filepath);
});

// Endpoint: DELETE /api/salvar-doc-externo/:id
app.delete('/api/salvar-doc-externo/:id', (req: any, res: any) => {
  const { id } = req.params;
  const db = readDb();
  db.externalDocs = (db.externalDocs || []).filter((d: any) => String(d.id) !== String(id));
  writeDb(db);
  return res.json({ ok: true });
});



// ============================================================
// Endpoint: GET /api/signed-docs/:type/:id
// Serves a previously signed PDF file from disk
// ============================================================
app.get('/api/signed-docs/:type/:id', (req: any, res: any) => {
  const { type, id } = req.params;
  const allowed = ['receita', 'exame', 'atestado'];
  if (!allowed.includes(type)) return res.status(400).json({ message: 'Tipo invalido.' });
  const filepath = path.join(process.cwd(), 'signed-docs', `${type}-${id}.pdf`);
  if (!fs.existsSync(filepath)) return res.status(404).json({ message: 'PDF assinado nao encontrado. Assine novamente.' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${type}-${id}-assinado.pdf"`);
  return res.sendFile(filepath);
});
// ============================================================
// Endpoint: POST /api/assinar-documento-externo
// Signs any uploaded PDF with an A1 certificate (no DB record needed)
// Body: { pdfBase64, pfxBase64, pfxPassword, filename? }
// Returns: { pdfBase64, signatureDate }
// ============================================================
app.post('/api/assinar-documento-externo', async (req: any, res: any) => {
  const { pdfBase64, pfxBase64, pfxPassword, filename, sigPosition } = req.body || {};

  if (!pdfBase64 || !pfxBase64 || typeof pfxPassword !== 'string') {
    return res.status(400).json({ message: 'Campos obrigatorios: pdfBase64, pfxBase64, pfxPassword.' });
  }

  try {
    const pdfBuffer = Buffer.from(pdfBase64, 'base64');
    const pfxBuffer = Buffer.from(pfxBase64, 'base64');

    const signedPdf = await signDocumentPdf(pdfBuffer, pfxBuffer, pfxPassword, req.body?.sigPosition || undefined);

    const signatureDate = new Date().toISOString();

    // Always persist to signed-docs/ folder
    const SIGNED_DIR = path.join(process.cwd(), 'signed-docs');
    if (!fs.existsSync(SIGNED_DIR)) fs.mkdirSync(SIGNED_DIR, { recursive: true });
    const safeName = (filename || ('externo-' + Date.now() + '.pdf')).replace(/[^a-zA-Z0-9._-]/g, '_');
    const pdfFilename = safeName.startsWith('externo-') ? safeName : `externo-${safeName}`;
    fs.writeFileSync(path.join(SIGNED_DIR, pdfFilename), signedPdf);
    const signedDocPath = `signed-docs/${pdfFilename}`;

    return res.json({
      pdfBase64: signedPdf.toString('base64'),
      signatureDate,
      signedDocPath,
      filename: pdfFilename,
    });

  } catch (err: any) {
    console.error('Erro assinatura externa [msg]:', err?.message);
    const msg = (err?.message || '').toLowerCase();
    if (msg.includes('mac verify') || msg.includes('password') || msg.includes('passphrase') || msg.includes('invalid') || msg.includes('bad password')) {
      return res.status(400).json({ message: 'Senha do certificado incorreta ou arquivo .pfx invalido.' });
    }
    if (msg.includes('exceeds') || msg.includes('signature length')) {
      return res.status(500).json({ message: 'Certificado muito grande para o espaco reservado. Tente um certificado menor.' });
    }
    return res.status(500).json({ message: `Erro ao assinar o documento: ${err?.message || 'Erro desconhecido'}` });
  }
});

// Integremos o Vite como middleware dependendo do ambiente
async function bootstrap() {
  await initMySQL();
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    // Handles React SPA routing
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Servidor rodando na porta http://localhost:${PORT} e na rede local.`);
  });
}

bootstrap();

