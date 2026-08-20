/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import Logo from "./components/Logo";
import AuthPage from "./components/AuthPage";
import PrescriptionPrint from "./components/PrescriptionPrint";
import DatabaseTab from "./components/DatabaseTab";
import AccessControlTab from "./components/AccessControlTab";
import { Dentist, Patient, Prescription, ExamRequest, MedicalCertificate, DocumentModel, Formulation} from "./types";
import {
  FileText,
  UserPlus,
  Users,
  Award,
  History,
  Activity,
  Plus,
  Trash2,
  Check,
  Search,
  Sparkles,
  Database,
  ShieldAlert,
  ChevronRight,
  ClipboardList,
  Printer,
  FileSpreadsheet,
  AlertCircle,
  HelpCircle,
  Pencil,
  X,
  Save,
  Lock
} from "lucide-react";

export default function App() {
  // Authentication & Global State
  const [token, setToken] = useState<string | null>(null);
  const [activeDentist, setActiveDentist] = useState<Dentist | null>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [receipts, setReceipts] = useState<Prescription[]>([]);
  const [exams, setExams] = useState<ExamRequest[]>([]);
  const [certificates, setCertificates] = useState<MedicalCertificate[]>([]);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [externalDocs, setExternalDocs] = useState<any[]>([]);
  const [templates, setTemplates] = useState<DocumentModel[]>([]);

  // Navigation state
  const [activeTab, setActiveTab] = useState<string>("receita_nova");

  // Print view state
  const [printDoc, setPrintDoc] = useState<{ type: 'receita' | 'exame' | 'atestado' | 'encaminhamento'; document: any; patient: Patient } | null>(null);

  // A1 certificate signing saving state
  const [a1SignSaving, setA1SignSaving] = useState(false);

  // Certificate A1 signing modal state
  const [certSignItem, setCertSignItem] = useState<any | null>(null);

  // Modal State for new Patient creation on the fly
  const [isPatientModalOpen, setIsPatientModalOpen] = useState(false);
  const [editingPatientId, setEditingPatientId] = useState<string | null>(null);
  const [patientError, setPatientError] = useState<string | null>(null);
  const [newPatientData, setNewPatientData] = useState({
    name: "",
    cpf: "",
    birthDate: "",
    phone: "",
    email: "",
    address: ""
  });

  // Dentist state additions for Surgeon-Dentist registration
  const [dentists, setDentists] = useState<Dentist[]>([]);
  const [isDentistModalOpen, setIsDentistModalOpen] = useState(false);
  const [editingDentistId, setEditingDentistId] = useState<string | null>(null);
  const [dentistError, setDentistError] = useState<string | null>(null);
  const [newDentistData, setNewDentistData] = useState({
    name: "Dr. ",
    cro: "",
    croState: "AL",
    cpf: "",
    email: "",
    specialties: ""
  });

  // Clear patient & dentist modal error when modal state shifts
  useEffect(() => {
    if (!isPatientModalOpen) {
      setPatientError(null);
    }
  }, [isPatientModalOpen]);

  useEffect(() => {
    if (!isDentistModalOpen) {
      setDentistError(null);
    }
  }, [isDentistModalOpen]);

  // ====================
  // FORM STATES OR STORES
  // ====================

  // 1. PRESCRIPTION WORKSPACE FORMS
  const [rxPatientId, setRxPatientId] = useState("");
  const [rxFormulations, setRxFormulations] = useState<Formulation[]>([]);
  const [rxObservations, setRxObservations] = useState("");
  // Adding manual formulation state
  const [manualDrugName, setManualDrugName] = useState("");
  const [manualDrugDosage, setManualDrugDosage] = useState("");
  const [manualDrugQty, setManualDrugQty] = useState("");
  const [manualDrugInstructions, setManualDrugInstructions] = useState("");


  // 2. EXAM WORKSPACE FORMS
  const [exPatientId, setExPatientId] = useState("");
  const [exCategory, setExCategory] = useState({
    radiographic: true,
    tomography: false,
    orthodontic: false
  });
  const [exSpecifics, setExSpecifics] = useState<string[]>([]);
  const [exIndications, setExIndications] = useState("");
  const [selectedTeeth, setSelectedTeeth] = useState<number[]>([]);
  const [manualExamText, setManualExamText] = useState("");

  // Tooth coordinate grid FDI map definitions
  const toothUpperRight = [18, 17, 16, 15, 14, 13, 12, 11];
  const toothUpperLeft = [21, 22, 23, 24, 25, 26, 27, 28];
  const toothLowerLeft = [31, 32, 33, 34, 35, 36, 37, 38];
  const toothLowerRight = [41, 42, 43, 44, 45, 46, 47, 48];

  // 3. CERTIFICATE WORKSPACE FORMS
  const [certPatientId, setCertPatientId] = useState("");
  const [certDays, setCertDays] = useState(1);
  const [certCidCode, setCertCidCode] = useState("");
  const [certShowCid, setCertShowCid] = useState(false);
  const [certReason, setCertReason] = useState("");
  const [certFullText, setCertFullText] = useState("");
  const [certTemplateId, setCertTemplateId] = useState("");

  // 4. REFERRAL (ENCAMINHAMENTO) FORMS
  const [refPatientId, setRefPatientId] = useState("");
  const [refSpecialty, setRefSpecialty] = useState("");
  const [refProfessional, setRefProfessional] = useState("");
  const [refReason, setRefReason] = useState("");

  // HISTORY FILTER STATES
  const [historySearch, setHistorySearch] = useState("");
  const [historyFilterType, setHistoryFilterType] = useState<'all' | 'receita' | 'exame' | 'atestado' | 'encaminhamento'>('all');

  // HISTORY EDIT / DELETE STATES
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<any | null>(null);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [editFields, setEditFields] = useState<Record<string, any>>({});

  // Load everything upon login
  useEffect(() => {
    if (token) {
      loadDatabase();
    }
  }, [token]);

  const loadDatabase = async () => {
    try {
      const [pRes, rRes, eRes, aRes, refRes, mRes, dRes, extRes] = await Promise.all([
        fetch("/api/pacientes").then(res => res.json()),
        fetch("/api/receitas").then(res => res.json()),
        fetch("/api/exames").then(res => res.json()),
        fetch("/api/atestados").then(res => res.json()),
        fetch("/api/encaminhamentos").then(res => res.json()),
        fetch("/api/modelos").then(res => res.json()),
        fetch("/api/dentistas").then(res => res.json()),
        fetch("/api/external-docs").then(res => res.ok ? res.json() : []).catch(() => []),
      ]);
      setPatients(pRes);
      setReceipts(rRes);
      setExams(eRes);
      setCertificates(aRes);
      setReferrals(refRes || []);
      setTemplates(mRes);
      setDentists(dRes || []);
      setExternalDocs(extRes || []);

      // Synchronize activeDentist to latest data or default
      if (dRes && dRes.length > 0) {
        const found = dRes.find((d: Dentist) => String(d.id) === String(activeDentist?.id));
        if (found) {
          setActiveDentist(found);
        } else if (!activeDentist) {
          setActiveDentist(dRes[0]);
        }
      }

      // Set default patient if available
      if (pRes.length > 0) {
        setRxPatientId(pRes[0].id);
        setExPatientId(pRes[0].id);
        setCertPatientId(pRes[0].id);
      }
    } catch (err) {
      console.error("Erro ao sincronizar do servidor:", err);
    }
  };

  const handleLogin = (jwtToken: string, dentistData: Dentist) => {
    setToken(jwtToken);
    setActiveDentist(dentistData);
  };

  const handleLogout = () => {
    setToken(null);
    setActiveDentist(null);
  };

  // Common quick-prescription list for fast click-adds
  const PRESET_MEDICATIONS = [
    { name: "Amoxicilina 500mg (Cápsulas)", dosage: "1 cápsula de 8 em 8 horas", qty: "21 cápsulas", inst: "Controle bacteriano. Uso por 7 dias." },
    { name: "Amoxicilina + Clavulanato de Potássio 875mg/125mg", dosage: "1 comprimido de 12 em 12 horas", qty: "14 comprimidos", inst: "Antibiótico de amplo espectro. Uso por 7 dias." },
    { name: "Azitromicina 500mg", dosage: "1 comprimido ao dia", qty: "3 comprimidos", inst: "Tomar longe das refeições. Uso por 3 dias." },
    { name: "Ibuprofeno 600mg (Comprimidos)", dosage: "1 comprimido de 12 em 12 horas", qty: "10 comprimidos", inst: "Anti-inflamatório. Tomar em caso de dor após refeição." },
    { name: "Cetoprofeno 100mg", dosage: "1 comprimido de 12 em 12 horas", qty: "10 comprimidos", inst: "Anti-inflamatório. Uso por no máximo 5 dias." },
    { name: "Dexametasona 4mg", dosage: "1 comprimido 1 hora antes do procedimento", qty: "1 comprimido", inst: "Corticosteroide para profilaxia inflamatória." },
    { name: "Dipirona Sódica 500mg/mL (Gotas)", dosage: "Tomar 30 a 40 gotas de 6 em 6 horas", qty: "1 frasco", inst: "Analgésico e antitérmico. Tomar se houver dor." },
    { name: "Paracetamol 750mg + Codeína 30mg", dosage: "1 comprimido de 6 em 6 horas", qty: "12 comprimidos", inst: "Analgésico potente. Tomar em caso de dor intensa." },
    { name: "Nimesulida 100mg", dosage: "1 comprimido de 12 em 12 horas", qty: "6 comprimidos", inst: "Anti-inflamatório. Uso por até 3 dias." },
    { name: "Digliconato de Clorexidina 0,12%", dosage: "Bochechar 15mL por 1 minuto", qty: "1 frasco", inst: "Antisséptico bucal. Usar de 12 em 12 horas por 7 dias." },
    { name: "Paracetamol 750mg", dosage: "Tomar 1 comprimido de 6 em 6 horas", qty: "16 comprimidos", inst: "Analgésico leve em caso de desconforto." },
  ];

  const handleAddPresetMedicine = (preset: typeof PRESET_MEDICATIONS[0]) => {
    const newItem: Formulation = {
      name: preset.name,
      dosage: preset.dosage,
      quantity: preset.qty,
      instructions: preset.inst
    };
    setRxFormulations(prev => [...prev, newItem]);
  };

  // Add customized manual pharmacological item
  const handleAddManualMedicine = () => {
    if (!manualDrugName.trim() || !manualDrugDosage.trim() || !manualDrugQty.trim()) {
      alert("Preencha ao menos Nome, Dosagem e Quantidade do medicamento.");
      return;
    }
    const newItem: Formulation = {
      name: manualDrugName,
      dosage: manualDrugDosage,
      quantity: manualDrugQty,
      instructions: manualDrugInstructions
    };
    setRxFormulations(prev => [...prev, newItem]);
    setManualDrugName("");
    setManualDrugDosage("");
    setManualDrugQty("");
    setManualDrugInstructions("");
  };

  const handleRemoveMedicine = (idx: number) => {
    setRxFormulations(prev => prev.filter((_, i) => i !== idx));
  };



  // EXAMS PRESETS CONFIG
  const PRESET_EXAMS = [
    "Radiografia Panorâmica de Mandíbula/Maxila (Ortopantomografia)",
    "Telerradiografia Lateral com traçado cefalométrico",
    "Radiografia Periapical (Boca Toda / Levantamento Periapical)",
    "Radiografia Interproximal (Bite-Wing)",
    "Radiografia Oclusal",
    "Tomografia Computadorizada Cone Beam de Maxila",
    "Tomografia Computadorizada Cone Beam de Mandíbula",
    "Tomografia Computadorizada Cone Beam de ATM (Articulação Temporomandibular)",
    "Tomografia Computadorizada Cone Beam de Região Específica (Dente Alvo)",
    "Escaneamento Intraoral 3D (Modelos e Escaneamento 3D)",
    "Fotografias Clínicas Extra-bucais e Intra-bucais",
    "Modelos de Gesso Físicos (Arcadas Superior e Inferior)",
    "Exame Histopatológico (Biópsia de Tecido Mole/Ósseo)",
    "Hemograma Completo",
    "Coagulograma Completo (TAP, PTT, TC, TS)",
    "Glicemia em Jejum",
    "Creatinina e Ureia (Avaliação Renal)",
    "Tempo de Sangramento (TS) e Tempo de Coagulação (TC)",
    "Sorologia Pré-Operatória (HIV, Hepatites B/C, Sífilis)"
  ];

  const handleToggleExamPreset = (exam: string) => {
    if (exSpecifics.includes(exam)) {
      setExSpecifics(prev => prev.filter(e => e !== exam));
    } else {
      setExSpecifics(prev => [...prev, exam]);
    }
  };

  const handleAddManualExam = () => {
    if (!manualExamText.trim()) return;
    if (!exSpecifics.includes(manualExamText.trim())) {
      setExSpecifics(prev => [...prev, manualExamText.trim()]);
    }
    setManualExamText("");
  };

  const handleToggleTooth = (tooth: number) => {
    if (selectedTeeth.includes(tooth)) {
      setSelectedTeeth(prev => prev.filter(t => t !== tooth));
    } else {
      setSelectedTeeth(prev => [...prev, tooth]);
    }
  };



  // Dynamic template placeholder substitution for clinical certificates
  const handleApplyCertificateTemplate = (templateId: string) => {
    const selectedTemplate = templates.find(t => String(t.id) === String(templateId));
    if (!selectedTemplate) return;

    const activePat = patients.find(p => String(p.id) === String(certPatientId));
    const patName = activePat ? activePat.name : "[Selecione o Paciente]";

    const now = new Date();
    const formattedStartTime = "09:00";
    const formattedEndTime = "11:00";

    let text = selectedTemplate.content
      .replace("{paciente}", patName)
      .replace("{dias}", String(certDays))
      .replace("{hora_inicio}", formattedStartTime)
      .replace("{hora_fim}", formattedEndTime);

    setCertFullText(text);
  };



  const handleToggleCid = (cidCode: string, description: string) => {
    setCertCidCode(cidCode);
    setCertShowCid(true);
    // Append or alter explanation reason
    setCertReason(description);
  };



  // Save document to DB then open the ITI sign guide modal
  const handleSaveDocument = async (docType: 'receita' | 'exame' | 'atestado' | 'encaminhamento', action: 'a1' | 'print' = 'a1') => {
    fetch('/api/log', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ msg: 'handleSaveDocument called', docType, rxPatientId, rxFormulationsLength: rxFormulations.length, action }) }).catch(e=>console.error(e));
    
    // --- Input validation ---
    let finalFormulations = [...rxFormulations];
    if (docType === 'receita') {
      if (manualDrugName.trim()) {
        const newMed = { name: manualDrugName, dosage: manualDrugDosage || 'Uso conforme recomendação médica.', quantity: manualDrugQty || '1 caixa', instructions: manualDrugInstructions || '' };
        finalFormulations.push(newMed);
        setRxFormulations(finalFormulations);
        setManualDrugName(""); setManualDrugDosage(""); setManualDrugQty(""); setManualDrugInstructions("");
      }

      if (!rxPatientId) { alert("Selecione um paciente cadastrado."); return; }
      if (finalFormulations.length === 0) { alert("Adicione ao menos um medicamento à receita."); return; }
    } else if (docType === 'exame') {
      if (!exPatientId) { alert("Por favor, escolha o paciente correspondente."); return; }
      const hasCategory = exCategory.radiographic || exCategory.tomography || exCategory.orthodontic;
      if (!hasCategory && exSpecifics.length === 0 && selectedTeeth.length === 0) {
        alert("Por favor, selecione ao menos uma categoria de exame, exames específicos ou dentes alvo.");
        return;
      }
    } else if (docType === 'atestado') {
      if (!certPatientId) { alert("Selecione um paciente correspondente."); return; }
      if (!certFullText.trim()) { alert("O texto do atestado está vazio."); return; }
    } else if (docType === 'encaminhamento') {
      if (!refPatientId) { alert("Selecione um paciente correspondente."); return; }
      if (!refSpecialty.trim() && !refProfessional.trim()) { alert("Informe a especialidade ou o profissional de destino."); return; }
    }

    // --- Save document to DB first ---
    setA1SignSaving(true);
    try {
      let savedDoc: any = null;
      let savedPatient: Patient | undefined;

      if (docType === 'receita') {
        fetch('/api/log', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ msg: 'Sending POST /api/receitas', rxPatientId, length: rxFormulations.length }) }).catch(e=>console.error(e));
        const res = await fetch("/api/receitas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dentistId: activeDentist?.id,
            patientId: rxPatientId,
            formulations: finalFormulations,
            observations: rxObservations
          })
        });
        savedDoc = await res.json();
        if (!res.ok) throw new Error(savedDoc.message || "Erro ao salvar receita.");
        setReceipts(prev => [savedDoc, ...prev]);
        savedPatient = patients.find(p => String(p.id) === String(savedDoc.patientId || rxPatientId));
        setRxFormulations([]);
        setRxObservations("");

      } else if (docType === 'exame') {
        let indicationsWithTeeth = exIndications;
        if (selectedTeeth.length > 0) {
          const teethStr = `Dentes alvo para a investigação: ${selectedTeeth.sort((a, b) => a - b).join(", ")}.`;
          indicationsWithTeeth = indicationsWithTeeth ? `${teethStr}\n${indicationsWithTeeth}` : teethStr;
        }
        const res = await fetch("/api/exames", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dentistId: activeDentist?.id,
            patientId: exPatientId,
            examTypes: exCategory,
            specificExams: exSpecifics,
            indications: indicationsWithTeeth
          })
        });
        savedDoc = await res.json();
        if (!res.ok) throw new Error(savedDoc.message || "Erro ao salvar pedido de exame.");
        setExams(prev => [savedDoc, ...prev]);
        savedPatient = patients.find(p => String(p.id) === String(savedDoc.patientId || exPatientId));
        setExSpecifics([]);
        setExIndications("");
        setSelectedTeeth([]);

      } else if (docType === 'atestado') {
        const res = await fetch("/api/atestados", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dentistId: activeDentist?.id,
            patientId: certPatientId,
            daysOfAbsence: certDays,
            reason: certReason || "Atendimento odontológico de urgência.",
            showCid: certShowCid,
            cid: certShowCid ? certCidCode : undefined,
            fullText: certFullText
          })
        });
        savedDoc = await res.json();
        if (!res.ok) throw new Error(savedDoc.message || "Erro ao salvar atestado.");
        setCertificates(prev => [savedDoc, ...prev]);
        savedPatient = patients.find(p => String(p.id) === String(savedDoc.patientId || certPatientId));
        setCertFullText("");
        setCertCidCode("");
        setCertShowCid(false);
        setCertReason("");
      } else if (docType === 'encaminhamento') {
        const res = await fetch("/api/encaminhamentos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dentistId: activeDentist?.id,
            patientId: refPatientId,
            destinationSpecialty: refSpecialty,
            destinationProfessional: refProfessional,
            clinicalReason: refReason
          })
        });
        savedDoc = await res.json();
        if (!res.ok) throw new Error(savedDoc.message || "Erro ao salvar encaminhamento.");
        setReferrals(prev => [savedDoc, ...prev]);
        savedPatient = patients.find(p => String(p.id) === String(savedDoc.patientId || refPatientId));
        setRefSpecialty("");
        setRefProfessional("");
        setRefReason("");
      }

      if (savedDoc && savedPatient) {
        if (action === 'print') {
          setPrintDoc({ type: docType, document: savedDoc, patient: savedPatient });
        } else {
          setCertSignItem({
            id: savedDoc.id,
            patientName: savedPatient.name,
            docType,
            date: savedDoc.date || new Date().toISOString(),
          });
        }
        setActiveTab("historico_listar");
      } else {
        const errMsg = `Erro interno do sistema: Falha ao cruzar dados do documento salvo (${!!savedDoc}) com o paciente selecionado (${!!savedPatient}).`;
        console.error(errMsg, { savedDoc, savedPatient, patientsLength: patients.length });
        alert(errMsg);
      }
    } catch (err) {
      console.error("Erro no handleSaveDocument:", err);
      alert(err instanceof Error ? err.message : "Erro ao salvar o documento.");
    } finally {
      setA1SignSaving(false);
    }
  };

  // Format CPF helper (XXX.XXX.XXX-XX)
  const formatCPF = (value: string): string => {
    const digits = value.replace(/\D/g, "");
    const truncated = digits.slice(0, 11);
    if (truncated.length <= 3) return truncated;
    if (truncated.length <= 6) return `${truncated.slice(0, 3)}.${truncated.slice(3)}`;
    if (truncated.length <= 9) return `${truncated.slice(0, 3)}.${truncated.slice(3, 6)}.${truncated.slice(6)}`;
    return `${truncated.slice(0, 3)}.${truncated.slice(3, 6)}.${truncated.slice(6, 9)}-${truncated.slice(9)}`;
  };

  // Validate CPF format and digits (standard ICP-Brasil algorithm)
  const validateCPF = (cpf: string): boolean => {
    const clean = cpf.replace(/\D/g, "");
    if (clean.length !== 11) return false;
    if (/^(\d)\1{10}$/.test(clean)) return false;

    let sum = 0;
    for (let i = 0; i < 9; i++) {
      sum += parseInt(clean.charAt(i)) * (10 - i);
    }
    let rev = 11 - (sum % 11);
    if (rev === 10 || rev === 11) rev = 0;
    if (rev !== parseInt(clean.charAt(9))) return false;

    sum = 0;
    for (let i = 0; i < 10; i++) {
      sum += parseInt(clean.charAt(i)) * (11 - i);
    }
    rev = 11 - (sum % 11);
    if (rev === 10 || rev === 11) rev = 0;
    if (rev !== parseInt(clean.charAt(10))) return false;

    return true;
  };

  // Quick Patient registration handler
  
  const openEditPatientModal = (patient: Patient) => {
    setEditingPatientId(patient.id);
    setNewPatientData({
      name: patient.name || "",
      cpf: patient.cpf || "",
      phone: patient.phone || ""
    });
    setIsPatientModalOpen(true);
  };

  const handleDeletePatient = async (id: string) => {
    if (!confirm("Tem certeza que deseja excluir este paciente? Esta ação não pode ser desfeita e pode apagar documentos associados.")) return;
    try {
      const res = await fetch(`/api/pacientes/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Falha ao excluir paciente");
      setPatients(prev => prev.filter(p => p.id !== id));
      if (rxPatientId === id) setRxPatientId("");
      if (exPatientId === id) setExPatientId("");
      if (certPatientId === id) setCertPatientId("");
      alert("Paciente excluído com sucesso.");
    } catch(err) {
      alert("Erro ao excluir paciente. Verifique se existem documentos vinculados.");
    }
  };

  const handleSavePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPatientData.name) {
      setPatientError("O campo Nome é obrigatório.");
      return;
    }

    if (newPatientData.cpf && !validateCPF(newPatientData.cpf)) {
      setPatientError("O CPF inserido é inválido. Digite um CPF válido com 11 dígitos no formato XXX.XXX.XXX-XX ou deixe em branco.");
      return;
    }

    setPatientError(null);
    try {
      const response = await fetch("/api/pacientes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newPatientData)
      });
      const added = await response.json();
      setPatients(prev => [...prev, added]);

      // Set as chosen patient in forms immediately
      setRxPatientId(added.id);
      setExPatientId(added.id);
      setCertPatientId(added.id);
      setRefPatientId(added.id);

      // Clean form and close modal
      setNewPatientData({
        name: "",
        cpf: "",
        birthDate: "",
        phone: "",
        email: "",
        address: ""
      });
      setIsPatientModalOpen(false);
    } catch (err) {
      setPatientError("Erro ao criar paciente.");
    }
  };

  // Quick Dentist registration handler
  
  const openEditDentistModal = (dentist: Dentist) => {
    setEditingDentistId(dentist.id);
    let parsedSpecialties = "";
    try {
      if (Array.isArray(dentist.specialties)) parsedSpecialties = dentist.specialties.join(", ");
      else if (typeof dentist.specialties === "string" && dentist.specialties.startsWith("[")) parsedSpecialties = JSON.parse(dentist.specialties).join(", ");
      else if (typeof dentist.specialties === "string") parsedSpecialties = dentist.specialties;
    } catch(e) {}
    
    setNewDentistData({
      name: dentist.name || "",
      cro: dentist.cro || "",
      croState: dentist.croState || "AL",
      cpf: dentist.cpf || "",
      email: dentist.email || "",
      specialties: parsedSpecialties
    });
    setIsDentistModalOpen(true);
  };

  const handleSaveDentist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDentistData.name || !newDentistData.cro) {
      setDentistError("Os campos Nome e CRO são obrigatórios.");
      return;
    }

    if (newDentistData.cpf && !validateCPF(newDentistData.cpf)) {
      setDentistError("O CPF inserido é inválido. Digite um CPF válido com 11 dígitos no formato XXX.XXX.XXX-XX ou deixe o campo em branco.");
      return;
    }

    setDentistError(null);
    try {
      const specialtiesArray = newDentistData.specialties
        ? newDentistData.specialties.split(",").map(s => s.trim()).filter(s => s.length > 0)
        : [];

      const payload = {
        name: newDentistData.name,
        cro: newDentistData.cro,
        croState: newDentistData.croState,
        cpf: newDentistData.cpf,
        email: newDentistData.email,
        specialties: specialtiesArray
      };

      const response = await fetch("/api/dentistas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      
      const added = await response.json();
      setDentists(prev => [...prev, added]);

      // Set as active dentist immediately
      setActiveDentist(added);

      // Clean form and close modal
      setNewDentistData({
        name: "Dr. ",
        cro: "",
        croState: "AL",
        cpf: "",
        email: "",
        specialties: ""
      });
      setIsDentistModalOpen(false);
      alert(`Dr(a). ${added.name} cadastrado(a) com sucesso e selecionado(a) como assinante ativo!`);
    } catch (err) {
      setDentistError("Erro ao criar cadastro de dentista.");
    }
  };

  // Filter and display structured historic items
  const getFilteredHistory = () => {
    const list: any[] = [];
    
    if (historyFilterType === 'all' || historyFilterType === 'receita') {
      receipts.forEach(r => list.push({ ...r, docType: 'receita', title: 'Receituário Clínico' }));
    }
    if (historyFilterType === 'all' || historyFilterType === 'exame') {
      exams.forEach(e => list.push({ ...e, docType: 'exame', title: 'Pedido de Exame' }));
    }
    if (historyFilterType === 'all' || historyFilterType === 'atestado') {
      certificates.forEach(c => list.push({ ...c, docType: 'atestado', title: 'Atestado Médico / Dentário' }));
    }
    if (historyFilterType === 'all' || historyFilterType === 'encaminhamento') {
      referrals.forEach(r => list.push({ ...r, docType: 'encaminhamento', title: 'Encaminhamento Clínico' }));
    }

    // Sort by timestamp or date decrescent
    let sorted = list.sort((a, b) => {
      const dateA = a.id; // timestamps are strings of Date.now() representation
      const dateB = b.id;
      return dateB.localeCompare(dateA);
    });

    if (historySearch.trim()) {
      const searchLower = historySearch.toLowerCase();
      sorted = sorted.filter(item => 
        item.patientName?.toLowerCase().includes(searchLower) ||
        item.patientCpf?.includes(searchLower)
      );
    }

    return sorted;
  };

  const handleOpenPrintFromHistory = (item: any) => {
    const parentPatient = patients.find(p => String(p.id) === String(item.patientId));
    if (!parentPatient) {
      alert("Paciente associado a este log não foi localizado.");
      return;
    }
    setPrintDoc({
      type: item.docType,
      document: item,
      patient: parentPatient
    });
  };

  const handleCloneReceipt = (item: any) => {
    if (item.docType === 'receita') {
      setRxPatientId(item.patientId);
      setRxFormulations(item.formulations || []);
      setRxObservations(item.observations || "");
      setActiveTab("receita_nova");
      alert("Prescrição clonada com sucesso! Você foi redirecionado para a aba de Nova Prescrição.");
    }
  };

  // Delete a history document by type and id
  const handleDeleteHistoryItem = async (item: any) => {
    const endpoint = item.docType === 'receita' ? 'receitas' : item.docType === 'exame' ? 'exames' : item.docType === 'encaminhamento' ? 'encaminhamentos' : 'atestados';
    try {
      const res = await fetch(`/api/${endpoint}/${item.id}`, { method: 'DELETE' });
      if (res.ok) {
        if (item.docType === 'receita') setReceipts(prev => prev.filter(r => String(r.id) !== String(item.id)));
        else if (item.docType === 'exame') setExams(prev => prev.filter(e => String(e.id) !== String(item.id)));
        else if (item.docType === 'encaminhamento') setReferrals(prev => prev.filter(e => String(e.id) !== String(item.id)));
        else setCertificates(prev => prev.filter(c => String(c.id) !== String(item.id)));
        setDeleteConfirmItem(null);
      } else {
        alert('Erro ao excluir o registro.');
      }
    } catch {
      alert('Erro de rede ao excluir o registro.');
    }
  };

  // Open edit modal for a history item
  const handleOpenEditHistoryItem = (item: any) => {
    setEditingItem(item);
    if (item.docType === 'receita') {
      setEditFields({ observations: item.observations || '' });
    } else if (item.docType === 'exame') {
      setEditFields({ indications: item.indications || '' });
    } else if (item.docType === 'encaminhamento') {
      setEditFields({ clinicalReason: item.clinicalReason || '' });
    } else {
      setEditFields({ reason: item.reason || '', fullText: item.fullText || '', daysOfAbsence: item.daysOfAbsence || 1 });
    }
  };

  // Save edited history item
  const handleSaveEditHistoryItem = async () => {
    if (!editingItem) return;
    const endpoint = editingItem.docType === 'receita' ? 'receitas' : editingItem.docType === 'exame' ? 'exames' : editingItem.docType === 'encaminhamento' ? 'encaminhamentos' : 'atestados';
    try {
      const res = await fetch(`/api/${endpoint}/${editingItem.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editFields)
      });
      if (res.ok) {
        const updated = await res.json();
        if (editingItem.docType === 'receita') setReceipts(prev => prev.map(r => String(r.id) === String(updated.id) ? updated : r));
        else if (editingItem.docType === 'exame') setExams(prev => prev.map(e => String(e.id) === String(updated.id) ? updated : e));
        else if (editingItem.docType === 'encaminhamento') setReferrals(prev => prev.map(e => String(e.id) === String(updated.id) ? updated : e));
        else setCertificates(prev => prev.map(c => String(c.id) === String(updated.id) ? updated : c));
        setEditingItem(null);
        setEditFields({});
      } else {
        alert('Erro ao salvar alterações.');
      }
    } catch {
      alert('Erro de rede ao salvar.');
    }
  };



  // Rendering conditional interface unless token is set
  const isAdmin = activeDentist?.role === "admin" || activeDentist?.id === "1" || activeDentist?.username === "dr.rimsky";

  if (!token) {
    return <AuthPage onLoginSuccess={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-[#0A0D14] flex flex-col font-sans text-slate-200">
      
      {/* Top Corporate Navigation Navbar */}
      <header className="bg-[#0F131C]/90 backdrop-blur-xl border-b border-slate-800/80 sticky top-0 z-40 px-6 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <Logo size="sm" className="cursor-pointer animate-fade-in" />
        
        {/* Clinician active control box */}
        <div className="flex items-center gap-3 self-end md:self-auto flex-wrap justify-end">
          <div className="flex items-center gap-2 text-xs bg-slate-950/60 border border-slate-800/80 rounded-2xl py-1 px-2.5">
            <div className="flex items-center gap-1.5 pl-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0"></span>
              <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider">Assinante:</span>
            </div>
            
            <select
              value={activeDentist?.id || ""}
              onChange={(e) => {
                const found = dentists.find(d => String(d.id) === String(e.target.value));
                if (found) {
                  setActiveDentist(found);
                }
              }}
              className="bg-transparent text-slate-300 text-xs font-semibold focus:outline-none pr-3 font-sans border-none cursor-pointer outline-none placeholder-slate-400"
            >
              <option value="" disabled className="bg-[#121824] text-slate-500">
                Selecione...
              </option>
              {dentists.map((d) => (
                <option key={d.id} value={d.id} className="bg-[#121824] text-slate-300 font-sans">
                  {d.name} ({d.croState}-{d.cro})
                </option>
              ))}
            </select>

            <button
              onClick={() => {
                setEditingDentistId(null);
                setNewDentistData({ name: "Dr. ", cro: "", croState: "AL", cpf: "", email: "", specialties: "" });
                setIsDentistModalOpen(true);
              }}
              className="bg-cyan-500/10 hover:bg-cyan-550/30 text-cyan-400 p-1.5 rounded-xl border border-cyan-500/20 transition cursor-pointer flex items-center justify-center shrink-0"
              title="Cadastrar Novo Cirurgião-Dentista"
            >
              <Plus className="h-3 w-3" />
            </button>
            {activeDentist && (
              <button
                onClick={() => openEditDentistModal(activeDentist)}
                className="bg-amber-500/10 hover:bg-amber-500/30 text-amber-400 p-1.5 rounded-xl border border-amber-500/20 transition cursor-pointer flex items-center justify-center shrink-0"
                title="Editar Meu Perfil"
              >
                <Pencil className="h-3 w-3" />
              </button>
            )}
          </div>

          <button
            onClick={handleLogout}
            className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold py-1.5 px-3 rounded-xl border border-slate-700/60 shadow-sm transition active:scale-[0.98] cursor-pointer"
          >
            Sair
          </button>
        </div>
      </header>

      {/* Primary Workspace Sidebar and Active tab grids */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Workspace Operations Side Menu */}
        <aside className="lg:col-span-1 space-y-4">
          
          {/* Main action index items */}
          <div className="bg-[#121824] rounded-3xl border border-slate-800/80 p-4 space-y-1.5 shadow-2xl">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-3.5 pb-2 block">Odontoprofissional</span>

            <button
              onClick={() => setActiveTab("receita_nova")}
              className={`w-full text-left py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-between transition cursor-pointer ${activeTab === 'receita_nova' ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/25 shadow-lg shadow-cyan-500/5' : 'text-slate-400 hover:bg-slate-800/30 hover:text-slate-200'}`}
            >
              <span className="flex items-center gap-2">
                <FileText className="h-4.5 w-4.5" />
                Receituário Digital
              </span>
              <ChevronRight className={`h-4 w-4 shrink-0 transition ${activeTab === 'receita_nova' ? 'rotate-90 text-cyan-400' : 'opacity-40'}`} />
            </button>

            <button
              onClick={() => setActiveTab("pedido_exame")}
              className={`w-full text-left py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-between transition cursor-pointer ${activeTab === 'pedido_exame' ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/25 shadow-lg shadow-cyan-500/5' : 'text-slate-400 hover:bg-slate-800/30 hover:text-slate-200'}`}
            >
              <span className="flex items-center gap-2">
                <ClipboardList className="h-4.5 w-4.5" />
                Pedido de Exame
              </span>
              <ChevronRight className={`h-4 w-4 shrink-0 transition ${activeTab === 'pedido_exame' ? 'rotate-90 text-cyan-400' : 'opacity-40'}`} />
            </button>

            <button
              onClick={() => setActiveTab("atestado_novo")}
              className={`w-full text-left py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-between transition cursor-pointer ${activeTab === 'atestado_novo' ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/25 shadow-lg shadow-cyan-500/5' : 'text-slate-400 hover:bg-slate-800/30 hover:text-slate-200'}`}
            >
              <span className="flex items-center gap-2">
                <FileSpreadsheet className="h-4.5 w-4.5" />
                Emitir Atestado
              </span>
              <ChevronRight className={`h-4 w-4 shrink-0 transition ${activeTab === 'atestado_novo' ? 'rotate-90 text-cyan-400' : 'opacity-40'}`} />
            </button>
            <button
              onClick={() => setActiveTab("encaminhamento_novo")}
              className={`w-full text-left py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-between transition cursor-pointer ${activeTab === 'encaminhamento_novo' ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/25 shadow-lg shadow-cyan-500/5' : 'text-slate-400 hover:bg-slate-800/30 hover:text-slate-200'}`}
            >
              <span className="flex items-center gap-2">
                <FileText className="h-4.5 w-4.5" />
                Encaminhamento
              </span>
              <ChevronRight className={`h-4 w-4 shrink-0 transition ${activeTab === 'encaminhamento_novo' ? 'rotate-90 text-cyan-400' : 'opacity-40'}`} />
            </button>
          </div>

          {/* Digital Signing Section */}
          <div className="bg-[#0e1520] rounded-3xl border border-indigo-900/40 p-4 space-y-1.5 shadow-2xl">
            <span className="text-[10px] font-bold text-indigo-400/70 uppercase tracking-widest pl-3.5 pb-2 block">Assinatura Digital</span>
            <button
              onClick={() => setActiveTab("assinar_externo")}
              className={`w-full text-left py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                activeTab === 'assinar_externo'
                  ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 shadow-lg shadow-indigo-500/5'
                  : 'text-slate-400 hover:bg-slate-800/30 hover:text-slate-200'
              }`}
            >
              <span className="flex items-center gap-2">
                <Lock className="h-4 w-4" />
                Assinar Documento
              </span>
              <ChevronRight className={`h-4 w-4 shrink-0 transition ${activeTab === 'assinar_externo' ? 'rotate-90 text-indigo-400' : 'opacity-40'}`} />
            </button>
          </div>

          {/* Audit and Logs */}
          <div className="bg-[#121824] rounded-3xl border border-slate-800/80 p-4 space-y-1.5 shadow-2xl">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-3.5 pb-2 block">Histórico & Compliance</span>

            <button
              onClick={() => setActiveTab("historico_listar")}
              className={`w-full text-left py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${activeTab === 'historico_listar' ? 'bg-[#1a2336] text-slate-100 border border-slate-700/60 shadow-md' : 'text-slate-400 hover:bg-slate-800/30 hover:text-slate-200'}`}
            >
              <History className="h-4.5 w-4.5" />
              Prescrições Emitidas
              <span className="ml-auto bg-slate-950 text-cyan-400 text-[10px] px-1.5 py-0.5 rounded-full font-bold border border-slate-800">
                {receipts.length + exams.length + certificates.length + externalDocs.length}
              </span>
            </button>



            <button
              onClick={() => setActiveTab("mysql_doc")}
              className={`w-full text-left py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${activeTab === 'mysql_doc' ? 'bg-[#1a2336] text-slate-100 border border-slate-700/60 shadow-md' : 'text-slate-400 hover:bg-slate-800/30 hover:text-slate-200'}`}
            >
              <Database className="h-4.5 w-4.5 text-slate-400" />
              Banco de Dados (MySQL)
            </button>

            {isAdmin && (
              <button
                onClick={() => setActiveTab("controle_acesso")}
                className={`w-full text-left py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${activeTab === 'controle_acesso' ? 'bg-[#1a2336] text-slate-100 border border-slate-700/60 shadow-md' : 'text-slate-400 hover:bg-slate-800/30 hover:text-slate-200'}`}
              >
                <Users className="h-4.5 w-4.5 text-cyan-400" />
                Controle de Acessos
              </button>
            )}
          </div>

          {/* Fast-Add Patient & Dentist buttons on sidebar */}
          <div className="space-y-2">
            <button
              onClick={() => { setEditingPatientId(null); setIsPatientModalOpen(true); }}
              className="w-full bg-[#121824] border border-slate-800/80 text-cyan-400 hover:bg-slate-800/30 font-bold px-4 py-3 rounded-2xl text-xs transition flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
            >
              <UserPlus className="h-4.5 w-4.5" />
              Cadastrar Novo Paciente
            </button>

            <button
              onClick={() => setIsDentistModalOpen(true)}
              className="w-full bg-cyan-600 hover:bg-cyan-500 text-white shadow-lg shadow-cyan-500/20 font-bold px-4 py-3 rounded-2xl text-xs transition flex items-center justify-center gap-2 hover:shadow-cyan-500/30 cursor-pointer active:scale-[0.98]"
            >
              <Award className="h-4.5 w-4.5" />
              Cadastrar Cirurgião-Dentista
            </button>
          </div>
        </aside>

        {/* Primary Screen Tabs Content Area */}
        <main className="lg:col-span-3">

          {/* EXTERNAL DOCUMENT SIGNING TAB */}
          {activeTab === "assinar_externo" && (
            <ExternalSignTab />
          )}

          {/* 1. PRESCRIPTION WORKSPACE TAB */}
          {activeTab === "receita_nova" && (
            <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6">
              
              {/* Header Title with AI hint */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center">
                    <FileText className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-800">Emissão de Receituário Clínico</h2>
                    <p className="text-xs text-gray-500 mt-0.5">Monte formulações farmacêuticas e prescreva medicamentos sob medida.</p>
                  </div>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSaveDocument('receita', 'a1');
                }}
                className="space-y-6"
              >
                
                {/* Patient selection */}
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/50 flex flex-col sm:flex-row items-end gap-4">
                  <div className="flex-1">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-1.5">
                      Paciente Beneficiário
                    </label>
                    <select
                      value={rxPatientId}
                      onChange={(e) => setRxPatientId(e.target.value)}
                      className="w-full bg-white border border-slate-200 focus:border-red-500 focus:ring-2 focus:ring-red-100 rounded-xl py-2 px-3 text-sm text-gray-700 outline-none transition"
                    >
                      <option value="">Selecione um Paciente...</option>
                      {patients.map(p => (
                        <option key={p.id} value={p.id}>{p.name} (CPF: {p.cpf})</option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => { setEditingPatientId(null); setIsPatientModalOpen(true); }}
                    className="bg-white hover:bg-slate-150 text-slate-700 font-semibold py-2 px-4 rounded-xl text-xs border border-slate-200 transition shrink-0 cursor-pointer h-[38px] flex items-center gap-1"
                  >
                    <Plus className="h-4 w-4" /> Cadastrar na Hora
                  </button>
                  {rxPatientId && (
                    <div className="flex gap-1 shrink-0">
                      <button type="button" onClick={() => openEditPatientModal(patients.find(p => p.id === rxPatientId)!)} className="bg-amber-100 text-amber-700 p-2 rounded-xl hover:bg-amber-200 transition cursor-pointer" title="Editar Paciente"><Pencil className="h-4 w-4" /></button>
                      <button type="button" onClick={() => handleDeletePatient(rxPatientId)} className="bg-red-100 text-red-700 p-2 rounded-xl hover:bg-red-200 transition cursor-pointer" title="Excluir Paciente"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  )}
                </div>



                {/* Main Drug builder: Preset clicks + manual inputs */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
                  
                  {/* Left prescription defaults lists */}
                  <div className="lg:col-span-1 space-y-4">
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-widest block">Farmacologia Clínica Padrão</span>
                    <p className="text-[11px] text-gray-500 leading-normal">Selecione medicamentos de uso constante na odontologia para carregar rapidamente:</p>
                    
                    <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
                      {PRESET_MEDICATIONS.map((preset, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleAddPresetMedicine(preset)}
                          className="w-full text-left bg-slate-50 hover:bg-red-50 p-2.5 rounded-xl border border-slate-100 hover:border-red-150 text-xs transition cursor-pointer flex flex-col gap-0.5 group"
                        >
                          <span className="font-bold text-slate-700 group-hover:text-red-700">{preset.name}</span>
                          <span className="text-slate-500 text-[10px] truncate">{preset.dosage} &bull; {preset.qty}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Right: Manual Medicine parameters with list builder */}
                  <div className="lg:col-span-2 space-y-4">
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-widest block">Adicionar Fármaco Manualmente</span>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                      <div>
                        <label className="text-[10px] text-slate-500 uppercase font-medium">Nome e Concentração</label>
                        <input
                          type="text"
                          value={manualDrugName}
                          onChange={(e) => setManualDrugName(e.target.value)}
                          placeholder="Ex: Paracetamol 750mg"
                          className="w-full bg-white border border-slate-200 focus:border-red-500 rounded-lg p-2 text-xs outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-500 uppercase font-medium">Dosagem / Frequência de Uso</label>
                        <input
                          type="text"
                          value={manualDrugDosage}
                          onChange={(e) => setManualDrugDosage(e.target.value)}
                          placeholder="Ex: Tomar 1 compr. de 8/8h"
                          className="w-full bg-white border border-slate-200 focus:border-red-500 rounded-lg p-2 text-xs outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-500 uppercase font-medium">Quantidade Surtida</label>
                        <input
                          type="text"
                          value={manualDrugQty}
                          onChange={(e) => setManualDrugQty(e.target.value)}
                          placeholder="Ex: 1 caixa ou 15 comprimidos"
                          className="w-full bg-white border border-slate-200 focus:border-red-500 rounded-lg p-2 text-xs outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-500 uppercase font-medium">Instruções Extras (Opcional)</label>
                        <input
                          type="text"
                          value={manualDrugInstructions}
                          onChange={(e) => setManualDrugInstructions(e.target.value)}
                          placeholder="Ex: Uso contínuo por 5 dias e tomar com água"
                          className="w-full bg-white border border-slate-200 focus:border-red-500 rounded-lg p-2 text-xs outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2 pt-2">
                        <button
                          type="button"
                          onClick={handleAddManualMedicine}
                          className="w-full bg-slate-800 hover:bg-slate-900 text-white font-bold py-2 rounded-xl text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <Plus className="h-4 w-4" /> Adicionar à Lista
                        </button>
                      </div>
                    </div>

                    {/* Active prescription elements preview within this editor */}
                    <div className="space-y-3">
                      <span className="font-bold text-xs uppercase tracking-wide text-slate-500 block">Lista de Prescrição Ativa</span>
                      
                      {rxFormulations.length === 0 ? (
                        <div className="text-center p-6 border border-dashed border-slate-200 rounded-xl bg-slate-50/50 text-slate-400 text-xs">
                          Nenhum fármaco adicionado à receita ainda.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {rxFormulations.map((item, idx) => (
                            <div key={idx} className="flex justify-between items-center bg-white border border-red-100 p-3.5 rounded-xl text-xs shadow-xs">
                              <div className="space-y-0.5">
                                <span className="font-bold text-slate-800 block text-sm">{item.name}</span>
                                <span className="text-slate-600 font-semibold block">Posologia: <span className="font-normal">{item.dosage}</span></span>
                                <span className="text-slate-600 font-semibold block">Quantidade: <span className="font-normal">{item.quantity}</span></span>
                                {item.instructions && <span className="text-slate-400 italic block">Instrução: {item.instructions}</span>}
                              </div>
                              
                              <button
                                type="button"
                                onClick={() => handleRemoveMedicine(idx)}
                                className="text-gray-400 hover:text-red-600 p-1 rounded-lg hover:bg-red-50 transition shrink-0 cursor-pointer"
                              >
                                <Trash2 className="h-4.5 w-4.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Free space observations */}
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-1.5">
                    Observações Clínicas Gerais (Clorexidina, fomento morno, etc.)
                  </label>
                  <textarea
                    value={rxObservations}
                    onChange={(e) => setRxObservations(e.target.value)}
                    placeholder="Ex: Fazer bochechos suaves com digliconato de clorexidina 0,12%..."
                    rows={2}
                    className="w-full bg-white border border-slate-200 focus:border-red-500 rounded-xl py-2 px-3 text-xs text-gray-800 outline-none transition"
                  />
                </div>

                                <div className="border-t border-slate-100 pt-5 flex flex-col sm:flex-row justify-end gap-3">
                  <button
                    type="button" onClick={(e) => { e.preventDefault(); handleSaveDocument(activeTab === "receita_nova" ? "receita" : activeTab === "pedido_exame" ? "exame" : "atestado", 'print'); }}
                    disabled={a1SignSaving}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold py-3 px-6 rounded-2xl shadow-lg shadow-emerald-500/25 active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto"
                  >
                    {a1SignSaving ? (
                      <><span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></span>Gerando...</>
                    ) : (
                      <><Printer className="h-4 w-4" /> Gerar PDF</>
                    )}
                  </button>

                  <button
                    type="button" onClick={(e) => { e.preventDefault(); handleSaveDocument(activeTab === "receita_nova" ? "receita" : activeTab === "pedido_exame" ? "exame" : "atestado", 'a1'); }}
                    disabled={a1SignSaving}
                    className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold py-3 px-6 rounded-2xl shadow-lg shadow-indigo-500/25 active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto"
                  >
                    {a1SignSaving ? (
                      <><span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></span>Salvando...</>
                    ) : (
                      <><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>
                      V2: Salvar e Assinar (A1)</>
                    )}
                  </button>
                </div>

              </form>
            </div>
          )}

          {/* 2. EXAM REQUEST TAB */}
          {activeTab === "pedido_exame" && (
            <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center">
                    <ClipboardList className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-800">Solicitação de Exames Complementares</h2>
                    <p className="text-xs text-gray-500 mt-0.5">Assinale exames radiográficos, tomografias ou documentações ortodônticas.</p>
                  </div>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSaveDocument('exame', 'a1');
                }}
                className="space-y-6"
              >
                
                {/* Patient Selector */}
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/50 flex flex-col sm:flex-row items-end gap-4">
                  <div className="flex-1">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-1.5">
                      Paciente Beneficiário
                    </label>
                    <select
                      value={exPatientId}
                      onChange={(e) => setExPatientId(e.target.value)}
                      className="w-full bg-white border border-slate-200 focus:border-red-500 rounded-xl py-2 px-3 text-sm text-gray-700 outline-none transition"
                    >
                      <option value="">Selecione um Paciente...</option>
                      {patients.map(p => (
                        <option key={p.id} value={p.id}>{p.name} (CPF: {p.cpf})</option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setEditingPatientId(null); setIsPatientModalOpen(true); }}
                    className="bg-white hover:bg-slate-150 text-slate-700 font-semibold py-2 px-4 rounded-xl text-xs border border-slate-200 transition shrink-0 cursor-pointer h-[38px] flex items-center gap-1"
                  >
                    <Plus className="h-4 w-4" /> Cadastrar Novo
                  </button>
                  {certPatientId && (
                    <div className="flex gap-1 shrink-0">
                      <button type="button" onClick={() => openEditPatientModal(patients.find(p => p.id === certPatientId)!)} className="bg-amber-100 text-amber-700 p-2 rounded-xl hover:bg-amber-200 transition cursor-pointer" title="Editar Paciente"><Pencil className="h-4 w-4" /></button>
                      <button type="button" onClick={() => handleDeletePatient(certPatientId)} className="bg-red-100 text-red-700 p-2 rounded-xl hover:bg-red-200 transition cursor-pointer" title="Excluir Paciente"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  )}
                  {exPatientId && (
                    <div className="flex gap-1 shrink-0">
                      <button type="button" onClick={() => openEditPatientModal(patients.find(p => p.id === exPatientId)!)} className="bg-amber-100 text-amber-700 p-2 rounded-xl hover:bg-amber-200 transition cursor-pointer" title="Editar Paciente"><Pencil className="h-4 w-4" /></button>
                      <button type="button" onClick={() => handleDeletePatient(exPatientId)} className="bg-red-100 text-red-700 p-2 rounded-xl hover:bg-red-200 transition cursor-pointer" title="Excluir Paciente"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  )}
                </div>

                {/* Exam Core category checkbox buttons */}
                <div className="space-y-3">
                  <span className="text-xs font-bold text-gray-400 grid-cols-3 uppercase tracking-widest block">Categoria Geral de Auditoria</span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => setExCategory(prev => ({ ...prev, radiographic: !prev.radiographic }))}
                      className={`p-3.5 rounded-2xl border text-xs text-left flex flex-col gap-1 transition cursor-pointer select-none ${exCategory.radiographic ? 'bg-red-50 border-red-300 text-red-900 font-bold shadow-xs' : 'bg-transparent border-slate-200/70 text-slate-500 hover:bg-slate-50'}`}
                    >
                      <span>Radiográfico</span>
                      <span className="text-[9px] font-normal uppercase text-slate-400">Panorâmica, bite-wing, periapical</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setExCategory(prev => ({ ...prev, tomography: !prev.tomography }))}
                      className={`p-3.5 rounded-2xl border text-xs text-left flex flex-col gap-1 transition cursor-pointer select-none ${exCategory.tomography ? 'bg-red-50 border-red-300 text-red-900 font-bold shadow-xs' : 'bg-transparent border-slate-200/70 text-slate-500 hover:bg-slate-50'}`}
                    >
                      <span>Tomográfico</span>
                      <span className="text-[9px] font-normal uppercase text-slate-400">Cone beam, cortes específicos</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setExCategory(prev => ({ ...prev, orthodontic: !prev.orthodontic }))}
                      className={`p-3.5 rounded-2xl border text-xs text-left flex flex-col gap-1 transition cursor-pointer select-none ${exCategory.orthodontic ? 'bg-red-50 border-red-300 text-red-900 font-bold shadow-xs' : 'bg-transparent border-slate-200/70 text-slate-500 hover:bg-slate-50'}`}
                    >
                      <span>Doc. Ortodôntica</span>
                      <span className="text-[9px] font-normal uppercase text-slate-400">Fotografias, modelos e cefalometria</span>
                    </button>
                  </div>
                </div>

                {/* INTERACTIVE DENTAL FDI 2-DIGIT TOOTH SELECTOR MAP */}
                <div className="bg-slate-50 border border-slate-200/60 p-5 rounded-2xl space-y-4">
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-1.5 border-b border-slate-200/60 pb-3">
                    <div>
                      <span className="font-bold text-xs uppercase tracking-wide text-slate-800 flex items-center gap-1">
                        Mapa Clínico de Quadrantes FDI (Clique para Vincular Dentes)
                      </span>
                      <p className="text-[10px] text-gray-500 leading-normal">Mapeamento internacional de dois dígitos (FDI). Dentes marcados aparecerão indexados no laudo.</p>
                    </div>

                    {selectedTeeth.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedTeeth([])}
                        className="text-[10px] text-red-600 font-bold uppercase hover:underline cursor-pointer text-left self-start"
                      >
                        Limpar seleção ({selectedTeeth.length})
                      </button>
                    )}
                  </div>

                  {/* Visual Quadrants Grid Representation */}
                  <div className="space-y-4 select-none">
                    
                    {/* Upper row (18-11 and 21-28) */}
                    <div className="flex flex-col sm:flex-row justify-between items-center bg-white border border-slate-100 p-3 rounded-xl gap-6">
                      
                      {/* Quadrant I (Upper Right) Decrescent coordinate */}
                      <div className="flex flex-col w-full sm:w-auto">
                        <span className="text-[8px] font-bold text-slate-400 uppercase mb-1.5 text-center block">Q1 (Sup. Direito)</span>
                        <div className="flex items-center gap-1 justify-center">
                          {toothUpperRight.map(tooth => (
                            <button
                              key={tooth}
                              type="button"
                              onClick={() => handleToggleTooth(tooth)}
                              className={`w-7 h-8 text-[11px] font-mono font-bold rounded-md border flex items-center justify-center transition cursor-pointer select-none active:scale-90 ${selectedTeeth.includes(tooth) ? 'bg-red-600 border-red-600 text-white shadow-sm' : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'}`}
                            >
                              {tooth}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Quadrant II (Upper Left) Cresc coordinate */}
                      <div className="flex flex-col w-full sm:w-auto">
                        <span className="text-[8px] font-bold text-slate-400 uppercase mb-1.5 text-center block">Q2 (Sup. Esquerdo)</span>
                        <div className="flex items-center gap-1 justify-center">
                          {toothUpperLeft.map(tooth => (
                            <button
                              key={tooth}
                              type="button"
                              onClick={() => handleToggleTooth(tooth)}
                              className={`w-7 h-8 text-[11px] font-mono font-bold rounded-md border flex items-center justify-center transition cursor-pointer select-none active:scale-90 ${selectedTeeth.includes(tooth) ? 'bg-red-600 border-red-600 text-white shadow-sm' : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'}`}
                            >
                              {tooth}
                            </button>
                          ))}
                        </div>
                      </div>

                    </div>

                    {/* Lower row (41-48 and 31-38) */}
                    <div className="flex flex-col sm:flex-row justify-between items-center bg-white border border-slate-100 p-3 rounded-xl gap-6">
                      
                      {/* Quadrant IV (Lower Right) Decresc coordinate */}
                      <div className="flex flex-col w-full sm:w-auto">
                        <span className="text-[8px] font-bold text-slate-400 uppercase mb-1.5 text-center block">Q4 (Inf. Direito)</span>
                        <div className="flex items-center gap-1 justify-center">
                          {toothLowerRight.map(tooth => (
                            <button
                              key={tooth}
                              type="button"
                              onClick={() => handleToggleTooth(tooth)}
                              className={`w-7 h-8 text-[11px] font-mono font-bold rounded-md border flex items-center justify-center transition cursor-pointer select-none active:scale-90 ${selectedTeeth.includes(tooth) ? 'bg-red-600 border-red-600 text-white shadow-sm' : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'}`}
                            >
                              {tooth}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Quadrant III (Lower Left) Cresc coordinate */}
                      <div className="flex flex-col w-full sm:w-auto">
                        <span className="text-[8px] font-bold text-slate-400 uppercase mb-1.5 text-center block">Q3 (Inf. Esquerdo)</span>
                        <div className="flex items-center gap-1 justify-center">
                          {toothLowerLeft.map(tooth => (
                            <button
                              key={tooth}
                              type="button"
                              onClick={() => handleToggleTooth(tooth)}
                              className={`w-7 h-8 text-[11px] font-mono font-bold rounded-md border flex items-center justify-center transition cursor-pointer select-none active:scale-90 ${selectedTeeth.includes(tooth) ? 'bg-red-600 border-red-600 text-white shadow-sm' : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'}`}
                            >
                              {tooth}
                            </button>
                          ))}
                        </div>
                      </div>

                    </div>

                  </div>
                </div>

                {/* Specific items selections */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                  
                  {/* Left preset exams choice list */}
                  <div className="space-y-3">
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-widest block">Exames Mais Solicitados</span>
                    <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
                      {PRESET_EXAMS.map((item, i) => (
                        <div
                          key={i}
                          onClick={() => handleToggleExamPreset(item)}
                          className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs cursor-pointer transition select-none ${exSpecifics.includes(item) ? 'bg-slate-50 border-slate-300 font-semibold' : 'bg-transparent border-slate-150 text-slate-600 hover:bg-slate-50/50'}`}
                        >
                          <input
                            type="checkbox"
                            checked={exSpecifics.includes(item)}
                            onChange={() => {}} // taken care by parent onClick
                            className="text-red-600 focus:ring-red-100 rounded cursor-pointer shrink-0"
                          />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Multi lists builder with manual addition */}
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-widest block">Exame Adicional ou Customizado</span>
                    
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={manualExamText}
                        onChange={(e) => setManualExamText(e.target.value)}
                        placeholder="Ex: Escaneamento intraoral para mockup..."
                        className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-gray-800 outline-none focus:bg-white"
                      />
                      
                      <button
                        type="button"
                        onClick={handleAddManualExam}
                        className="bg-slate-800 hover:bg-slate-900 text-white font-bold px-4 py-2 rounded-xl text-xs transition cursor-pointer inline-flex items-center shrink-0"
                      >
                        <Plus className="h-4.5 w-4.5" /> Adicionar
                      </button>
                    </div>

                    {/* Lists output elements */}
                    <div className="space-y-3 pt-2">
                      <span className="font-bold text-xs uppercase tracking-wide text-slate-500 block">Exames Selecionados para Impressão</span>
                      
                      {exSpecifics.length === 0 ? (
                        <div className="text-center p-6 border border-dashed border-slate-200 rounded-xl bg-slate-50/50 text-slate-400 text-xs">
                          Assinale exames recomendados à esquerda ou adicione manualmente.
                        </div>
                      ) : (
                        <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
                          {exSpecifics.map((exItem, idx) => (
                            <div key={idx} className="flex justify-between items-center bg-white border border-slate-150 py-1.5 px-3.5 rounded-xl text-xs">
                              <span className="text-slate-800 leading-snug">{exItem}</span>
                              <button
                                type="button"
                                onClick={() => handleToggleExamPreset(exItem)}
                                className="text-gray-400 hover:text-red-600 transition p-1 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Indications observations */}
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-1.5">
                    Justificativa Clínica / Informações Adicionais
                  </label>
                  <textarea
                    value={exIndications}
                    onChange={(e) => setExIndications(e.target.value)}
                    placeholder="Ex: Identificação diagnóstica de supranumerários e nível ósseo para ancoragem ortodôntica..."
                    rows={2}
                    className="w-full bg-white border border-slate-200 focus:border-red-500 rounded-xl py-2 px-3 text-xs text-gray-800 outline-none transition"
                  />
                </div>

                                <div className="border-t border-slate-100 pt-5 flex flex-col sm:flex-row justify-end gap-3">
                  <button
                    type="button" onClick={(e) => { e.preventDefault(); handleSaveDocument(activeTab === "receita_nova" ? "receita" : activeTab === "pedido_exame" ? "exame" : "atestado", 'print'); }}
                    disabled={a1SignSaving}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold py-3 px-6 rounded-2xl shadow-lg shadow-emerald-500/25 active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto"
                  >
                    {a1SignSaving ? (
                      <><span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></span>Gerando...</>
                    ) : (
                      <><Printer className="h-4 w-4" /> Gerar PDF</>
                    )}
                  </button>

                  <button
                    type="button" onClick={(e) => { e.preventDefault(); handleSaveDocument(activeTab === "receita_nova" ? "receita" : activeTab === "pedido_exame" ? "exame" : "atestado", 'a1'); }}
                    disabled={a1SignSaving}
                    className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold py-3 px-6 rounded-2xl shadow-lg shadow-indigo-500/25 active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto"
                  >
                    {a1SignSaving ? (
                      <><span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></span>Salvando...</>
                    ) : (
                      <><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>
                      V2: Salvar e Assinar (A1)</>
                    )}
                  </button>
                </div>

              </form>
            </div>
          )}

          {/* 3. CERTIFICATE FORM TAB */}
          {activeTab === "atestado_novo" && (
            <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center">
                    <FileSpreadsheet className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-800">Emissão de Atestados Clínicos</h2>
                    <p className="text-xs text-gray-500 mt-0.5">Emita laudos e atestados rápidos com prazos correspondentes e CID.</p>
                  </div>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSaveDocument('atestado', 'a1');
                }}
                className="space-y-6"
              >
                
                {/* Patient selection */}
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/50 flex flex-col sm:flex-row items-end gap-4">
                  <div className="flex-1">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-1.5">
                      Paciente Beneficiário
                    </label>
                    <select
                      value={certPatientId}
                      onChange={(e) => setCertPatientId(e.target.value)}
                      className="w-full bg-white border border-slate-200 focus:border-red-500 rounded-xl py-2 px-3 text-sm text-gray-700 outline-none transition"
                    >
                      <option value="">Selecione um Paciente...</option>
                      {patients.map(p => (
                        <option key={p.id} value={p.id}>{p.name} (CPF: {p.cpf})</option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setEditingPatientId(null); setIsPatientModalOpen(true); }}
                    className="bg-white hover:bg-slate-150 text-slate-700 font-semibold py-2 px-4 rounded-xl text-xs border border-slate-200 transition shrink-0 cursor-pointer h-[38px] flex items-center gap-1"
                  >
                    <Plus className="h-4 w-4" /> Cadastrar Novo
                  </button>
                </div>

                {/* Sub configuration options: Days of absence, templates & CID */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  
                  {/* Absence slider days */}
                  <div className="space-y-2">
                    <div className="flex justify-between items-baseline">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block">
                        Dias de Afastamento
                      </label>
                      <span className="text-sm font-bold text-red-600 block bg-red-50 px-2 py-0.5 rounded-lg border border-red-100">{certDays} {certDays === 1 ? 'dia' : 'dias'}</span>
                    </div>

                    <input
                      type="range"
                      min={1}
                      max={15}
                      value={certDays}
                      onChange={(e) => setCertDays(Number(e.target.value))}
                      className="w-full accent-red-600 cursor-pointer py-1.5"
                    />
                    <span className="text-[10px] text-gray-400 block leading-none">De 1 a 15 dias de repouso clínico autorizados.</span>
                  </div>

                  {/* CID Configuration toggle */}
                  <div className="space-y-2 relative">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block mb-1">
                      Classificação CID Odonto
                    </label>
                    
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setCertShowCid(prev => !prev)}
                        className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold transition cursor-pointer leading-normal ${certShowCid ? 'bg-red-50 border-red-300 text-red-800' : 'bg-transparent border-slate-200/80 text-slate-500 hover:bg-slate-50'}`}
                      >
                        {certShowCid ? '✓ Exibir CID no atestado' : 'Ocultar CID'}
                      </button>

                      {certShowCid && (
                        <input
                          type="text"
                          value={certCidCode}
                          onChange={(e) => setCertCidCode(e.target.value)}
                          placeholder="Ex: K04.0"
                          maxLength={6}
                          className="w-20 bg-slate-50 border border-slate-200 rounded-lg p-1.5 text-xs font-mono font-bold text-center text-slate-800 focus:outline-none focus:border-red-500 uppercase"
                        />
                      )}
                    </div>
                  </div>

                  {/* Templates dynamic drop selector */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block">
                      Modelo Pré-salvo (Template)
                    </label>
                    <select
                      value={certTemplateId}
                      onChange={(e) => {
                        setCertTemplateId(e.target.value);
                        handleApplyCertificateTemplate(e.target.value);
                      }}
                      className="w-full bg-slate-50 border border-slate-200 focus:border-red-500 rounded-xl py-2 px-3 text-xs text-gray-600 outline-none cursor-pointer"
                    >
                      <option value="">Escolher modelo padrão...</option>
                      {templates.filter(t => t.category === 'atestado').map(t => (
                        <option key={t.id} value={t.id}>{t.title}</option>
                      ))}
                    </select>
                  </div>

                </div>

                {/* Common odontological CIDs click presets */}
                <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2.5">Códigos CID Comuns em Odontologia</span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleCid("K01.1", "Cirurgia de dentes impactados / inclusos para exodontia cirúrgica.")}
                      className="bg-white hover:bg-red-50 border border-slate-200 hover:border-red-300 px-3 py-1.5 rounded-lg text-xs cursor-pointer text-left transition select-none flex items-center gap-1.5"
                    >
                      <span className="font-mono font-bold text-red-650 bg-red-100/50 px-1.5 py-0.2 rounded">K01.1</span>
                      <span className="text-slate-600 text-[10px]">Dente Inclusos</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleCid("K04.0", "Atendimento clínico urgente de endodontia decorrente de pulpite aguda.")}
                      className="bg-white hover:bg-red-50 border border-slate-200 hover:border-red-300 px-3 py-1.5 rounded-lg text-xs cursor-pointer text-left transition select-none flex items-center gap-1.5"
                    >
                      <span className="font-mono font-bold text-red-650 bg-red-100/50 px-1.5 py-0.2 rounded">K04.0</span>
                      <span className="text-slate-600 text-[10px]">Pulpite</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleCid("K05.2", "Tratamento cirúrgico/clínico decorrente de periodontite aguda localizada.")}
                      className="bg-white hover:bg-red-50 border border-slate-200 hover:border-red-300 px-3 py-1.5 rounded-lg text-xs cursor-pointer text-left transition select-none flex items-center gap-1.5"
                    >
                      <span className="font-mono font-bold text-red-650 bg-red-100/50 px-1.5 py-0.2 rounded">K05.2</span>
                      <span className="text-slate-600 text-[10px]">Periodontite</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleCid("K08.8", "Procedimento cirúrgico ou urgência odontológica clínica devido a dores agudas.")}
                      className="bg-white hover:bg-red-50 border border-slate-200 hover:border-red-300 px-3 py-1.5 rounded-lg text-xs cursor-pointer text-left transition select-none flex items-center gap-1.5"
                    >
                      <span className="font-mono font-bold text-red-650 bg-red-100/50 px-1.5 py-0.2 rounded">K08.8</span>
                      <span className="text-slate-600 text-[10px]">Outras dores dente</span>
                    </button>
                  </div>
                </div>



                {/* Live editable template full text */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block">
                    Corpo de Texto do Atestado Odontológico (Editável)
                  </label>
                  <textarea
                    value={certFullText}
                    onChange={(e) => setCertFullText(e.target.value)}
                    placeholder="O texto do atestado aparecerá aqui..."
                    rows={6}
                    className="w-full bg-white border border-slate-200 focus:border-red-500 rounded-2xl py-3 px-4 text-sm text-gray-800 leading-relaxed outline-none transition"
                  />
                  <span className="text-[10px] text-gray-400 block leading-normal italic">Insira ou modifique livremente o texto acima. Ele será impresso em papel timbrado.</span>
                </div>

                                <div className="border-t border-slate-100 pt-5 flex flex-col sm:flex-row justify-end gap-3">
                  <button
                    type="button" onClick={(e) => { e.preventDefault(); handleSaveDocument(activeTab === "receita_nova" ? "receita" : activeTab === "pedido_exame" ? "exame" : "atestado", 'print'); }}
                    disabled={a1SignSaving}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold py-3 px-6 rounded-2xl shadow-lg shadow-emerald-500/25 active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto"
                  >
                    {a1SignSaving ? (
                      <><span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></span>Gerando...</>
                    ) : (
                      <><Printer className="h-4 w-4" /> Gerar PDF</>
                    )}
                  </button>

                  <button
                    type="button" onClick={(e) => { e.preventDefault(); handleSaveDocument(activeTab === "receita_nova" ? "receita" : activeTab === "pedido_exame" ? "exame" : "atestado", 'a1'); }}
                    disabled={a1SignSaving}
                    className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold py-3 px-6 rounded-2xl shadow-lg shadow-indigo-500/25 active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto"
                  >
                    {a1SignSaving ? (
                      <><span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></span>Salvando...</>
                    ) : (
                      <><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>
                      V2: Salvar e Assinar (A1)</>
                    )}
                  </button>
                </div>

              </form>
            </div>
          )}

          {/* ENCAMINHAMENTO CLÍNICO TAB */}
          {activeTab === "encaminhamento_novo" && (
            <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <FileText className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-800">Emissão de Encaminhamento</h2>
                    <p className="text-xs text-gray-500 mt-0.5">Encaminhe o paciente para outros especialistas ou profissionais.</p>
                  </div>
                </div>
              </div>
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Selecione o Paciente *</label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <select value={refPatientId} onChange={(e) => setRefPatientId(e.target.value)} className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 appearance-none outline-none transition cursor-pointer">
                        <option value="">Selecione ou busque um paciente...</option>
                        {patients.map(p => ( <option key={p.id} value={p.id}>{p.name} ({p.cpf})</option> ))}
                      </select>
                      <UserPlus className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                    </div>
                    <button type="button" onClick={() => setIsPatientModalOpen(true)} className="bg-cyan-50 hover:bg-cyan-100 text-cyan-700 border border-cyan-200 p-3 rounded-xl transition cursor-pointer" title="Novo Paciente"><Plus className="h-5 w-5" /></button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Especialidade de Destino</label>
                    <input type="text" value={refSpecialty} onChange={e => setRefSpecialty(e.target.value)} placeholder="Ex: Cirurgia Bucomaxilofacial, Endodontia..." className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 outline-none transition" />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Profissional de Destino</label>
                    <input type="text" value={refProfessional} onChange={e => setRefProfessional(e.target.value)} placeholder="Nome do profissional (opcional)" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 outline-none transition" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Motivo Clínico / Justificativa</label>
                  <textarea value={refReason} onChange={e => setRefReason(e.target.value)} placeholder="Descreva o motivo do encaminhamento..." rows={6} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 outline-none transition resize-none"></textarea>
                </div>
                <div className="pt-4 flex flex-col sm:flex-row gap-3 items-center justify-end border-t border-slate-100">
                  <button type="button" onClick={(e) => { e.preventDefault(); handleSaveDocument("encaminhamento", 'print'); }} disabled={a1SignSaving} className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold py-3 px-6 rounded-2xl shadow-lg shadow-emerald-500/25 active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto">
                    {a1SignSaving ? (<><span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></span>Gerando...</>) : (<><Printer className="h-4 w-4" /> Gerar PDF</>)}
                  </button>
                  <button type="button" onClick={(e) => { e.preventDefault(); handleSaveDocument("encaminhamento", 'a1'); }} disabled={a1SignSaving} className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold py-3 px-6 rounded-2xl shadow-lg shadow-indigo-500/25 active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto">
                    {a1SignSaving ? (<><span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></span>Salvando...</>) : (<><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg> V2: Salvar e Assinar (A1)</>)}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 4. CLINICAL HISTORY LOGS TAB */}
          {activeTab === "historico_listar" && (
            <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-2xl bg-slate-800 text-white flex items-center justify-center">
                    <History className="h-6 w-6 text-slate-400" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-800">Histórico de Prescrições e Emissões</h2>
                    <p className="text-xs text-gray-500 mt-0.5">Audite e imprima novamente receitas ou atestados gerados no dia a dia.</p>
                  </div>
                </div>
              </div>

              {/* Filters line */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <span className="absolute left-3 top-2.5 text-gray-400">
                    <Search className="h-4.5 w-4.5" />
                  </span>
                  <input
                    type="text"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder="Pesquisar por paciente de destino ou CPF..."
                    className="w-full bg-slate-50 focus:bg-white border border-slate-200 placeholder-slate-400 rounded-xl py-2 pl-10 pr-4 text-xs text-slate-800 transition outline-none"
                  />
                </div>

                <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl self-start">
                  <button
                    onClick={() => setHistoryFilterType('all')}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${historyFilterType === 'all' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Todos
                  </button>
                  <button
                    onClick={() => setHistoryFilterType('receita')}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${historyFilterType === 'receita' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Receitas
                  </button>
                  <button
                    onClick={() => setHistoryFilterType('exame')}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${historyFilterType === 'exame' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Exames
                  </button>
                  <button
                    onClick={() => setHistoryFilterType('atestado')}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${historyFilterType === 'atestado' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Atestados
                  </button>
                  <button
                    onClick={() => setHistoryFilterType('encaminhamento')}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${historyFilterType === 'encaminhamento' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Encaminhamentos
                  </button>
                  <button
                    onClick={() => setHistoryFilterType('externo')}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${historyFilterType === 'externo' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Externos
                  </button>
                </div>
              </div>

              {/* Grid representation list logs */}
              {(getFilteredHistory().length === 0 && (historyFilterType !== 'all' || externalDocs.length === 0)) ? (
                <div className="p-12 border border-dashed border-slate-200 rounded-2xl text-center text-slate-400 text-xs">
                  Nenhum registro localizado para os filtros informados.
                </div>
              ) : (
                <div className="space-y-4">
                  {getFilteredHistory().map((item, idx) => (
                    <div key={`${item.docType}-${item.id}`} className="border border-slate-200/80 rounded-2xl p-5 hover:border-slate-300 transition hover:shadow-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white">
                      
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide ${item.docType === 'receita' ? 'bg-red-100 text-red-800' : item.docType === 'exame' ? 'bg-cyan-100 text-cyan-800' : 'bg-amber-100 text-amber-800'}`}>
                            {item.docType}
                          </span>
                          {item.signedAt && (
                            <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide bg-emerald-100 text-emerald-800 flex items-center gap-1">
                              <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>
                              Assinado A1
                            </span>
                          )}
                          <span className="text-[11px] text-gray-400 font-mono">Assinado em {new Date(item.signatureDate || item.date).toLocaleDateString('pt-BR')}</span>
                        </div>

                        <h4 className="font-bold text-gray-800 text-sm md:text-md">{item.patientName}</h4>
                        
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
                          <span>CPF: <strong className="font-bold">{item.patientCpf}</strong></span>
                          <span>&bull;</span>
                          <span>Dentista: <strong className="font-bold">{item.dentistName}</strong></span>
                        </div>

                        {item.docType === 'receita' && item.formulations && (
                          <div className="text-[11px] text-slate-500 leading-normal max-w-xl truncate mt-1">
                            Prescrição: {item.formulations.map((f: any) => f.name).join(", ")}
                          </div>
                        )}
                        {item.docType === 'exame' && item.specificExams && (
                          <div className="text-[11px] text-slate-500 leading-normal max-w-xl truncate mt-1">
                            Exames solicitados: {item.specificExams.join(", ")}
                          </div>
                        )}
                        {item.docType === 'atestado' && item.reason && (
                          <div className="text-[11px] text-slate-500 leading-normal max-w-xl truncate mt-1">
                            Afastamento: {item.reason} {item.cid ? `(CID: ${item.cid})` : ''}
                          </div>
                        )}
                        {item.docType === 'encaminhamento' && (item.destinationSpecialty || item.destinationProfessional) && (
                          <div className="text-[11px] text-slate-500 leading-normal max-w-xl truncate mt-1">
                            Para: {item.destinationProfessional ? item.destinationProfessional + (item.destinationSpecialty ? ` (${item.destinationSpecialty})` : '') : item.destinationSpecialty}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto flex-wrap">
                        {item.docType === 'receita' && (
                          <button
                            onClick={() => handleCloneReceipt(item)}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2 px-3 rounded-xl text-xs transition active:scale-[0.96] cursor-pointer"
                            title="Clonar formulações para nova receita"
                          >
                            Reutilizar
                          </button>
                        )}

                        <button
                          onClick={() => handleOpenEditHistoryItem(item)}
                          className="bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold py-2 px-3 rounded-xl text-xs transition active:scale-[0.96] cursor-pointer flex items-center gap-1"
                          title="Editar registro"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Editar
                        </button>

                        <button
                          onClick={() => setCertSignItem(item)}
                          className={`font-bold py-2 px-3 rounded-xl text-xs transition active:scale-[0.96] cursor-pointer flex items-center gap-1 ${item.signedAt ? 'bg-slate-50 hover:bg-slate-100 text-slate-500' : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700'}`}
                          title="Assinar digitalmente com Certificado A1 ICP-Brasil"
                        >
                          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>
                          {item.signedAt ? 'Re-assinar' : 'V2: Assinar A1'}
                        </button>

                        {item.signedAt && (
                          <a
                            href={`/api/signed-docs/${item.docType}/${item.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-3 rounded-xl text-xs transition cursor-pointer flex items-center gap-1 active:scale-[0.96]"
                            title="Baixar PDF já assinado digitalmente"
                          >
                            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4m4-5l5 5 5-5m-5 5V3"/></svg>
                            Baixar Assinado
                          </a>
                        )}

                        <button
                          onClick={() => setDeleteConfirmItem(item)}
                          className="bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold py-2 px-3 rounded-xl text-xs transition active:scale-[0.96] cursor-pointer flex items-center gap-1"
                          title="Excluir registro"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>

                        <button
                          onClick={() => handleOpenPrintFromHistory(item)}
                          className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-xl text-xs transition hover:shadow-md cursor-pointer flex items-center gap-1.5 active:scale-[0.96]"
                        >
                          <Printer className="h-4 w-4" />
                          Imprimir
                        </button>
                      </div>

                    </div>
                  ))}
                </div>
              )}

              {/* External signed documents section */}
              {(historyFilterType === 'all' || historyFilterType === 'externo') && externalDocs.length > 0 && (
                <div className="space-y-3">
                  {historyFilterType === 'all' && (
                    <div className="flex items-center gap-3 pt-2">
                      <div className="h-px flex-1 bg-slate-100"/>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Documentos Externos Assinados</span>
                      <div className="h-px flex-1 bg-slate-100"/>
                    </div>
                  )}
                  {externalDocs
                    .filter(doc => !historySearch || doc.filename?.toLowerCase().includes(historySearch.toLowerCase()) || doc.patientName?.toLowerCase().includes(historySearch.toLowerCase()))
                    .sort((a: any, b: any) => new Date(b.signedAt).getTime() - new Date(a.signedAt).getTime())
                    .map((doc: any) => (
                    <div key={doc.id} className="border border-violet-100 rounded-2xl p-5 hover:border-violet-200 transition flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide bg-violet-100 text-violet-800">Doc. Externo</span>
                          <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide bg-emerald-100 text-emerald-800 flex items-center gap-1">
                            <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>
                            Assinado A1
                          </span>
                          <span className="text-[11px] text-gray-400 font-mono">{new Date(doc.signedAt).toLocaleString('pt-BR')}</span>
                        </div>
                        <h4 className="font-bold text-gray-800 text-sm truncate max-w-xs">{doc.filename}</h4>
                        {doc.patientName && <p className="text-[11px] text-slate-500">Paciente: <strong>{doc.patientName}</strong></p>}
                        {doc.note && <p className="text-[11px] text-slate-400 italic truncate max-w-xs">{doc.note}</p>}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {doc.signedDocPath && (
                          <a href={`/signed-docs-file?path=${encodeURIComponent(doc.signedDocPath)}`}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-3 rounded-xl text-xs transition cursor-pointer flex items-center gap-1 active:scale-[0.96]"
                            onClick={e => {
                              e.preventDefault();
                              fetch('/api/external-docs-download/' + doc.id)
                                .then(r => r.ok ? r.blob() : Promise.reject())
                                .then(blob => {
                                  const url = URL.createObjectURL(blob);
                                  Object.assign(document.createElement('a'), { href: url, download: doc.filename }).click();
                                  URL.revokeObjectURL(url);
                                }).catch(() => alert('Arquivo nao encontrado no servidor.'));
                            }}>
                            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4m4-5l5 5 5-5m-5 5V3"/></svg>
                            Baixar
                          </a>
                        )}
                        <button
                          onClick={() => {
                            fetch('/api/external-docs-download/' + doc.id)
                              .then(r => r.ok ? r.blob() : Promise.reject())
                              .then(blob => {
                                const url = URL.createObjectURL(blob);
                                const w = window.open(url, '_blank');
                                if (w) w.onload = () => w.print();
                              }).catch(() => alert('Arquivo nao encontrado no servidor.'));
                          }}
                          className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2 px-3 rounded-xl text-xs transition active:scale-[0.96] cursor-pointer flex items-center gap-1"
                          title="Imprimir documento">
                          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                        </button>
                        <button
                          onClick={async () => {
                            if (!confirm('Remover este documento do histórico?')) return;
                            await fetch('/api/salvar-doc-externo/' + doc.id, { method: 'DELETE' });
                            loadDatabase();
                          }}
                          className="bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold py-2 px-3 rounded-xl text-xs transition active:scale-[0.96] cursor-pointer flex items-center gap-1">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

            </div>
          )}

          {/* DELETE CONFIRMATION MODAL */}
          {deleteConfirmItem && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm p-7 border border-rose-100 relative">
                <div className="flex items-center gap-3 mb-4">
                  <div className="h-11 w-11 rounded-2xl bg-rose-100 flex items-center justify-center shrink-0">
                    <Trash2 className="h-5 w-5 text-rose-600" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-base">Excluir registro?</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Esta ação não pode ser desfeita.</p>
                  </div>
                </div>
                <div className="bg-rose-50 rounded-2xl p-3.5 mb-5 text-sm">
                  <p className="font-semibold text-rose-800">{deleteConfirmItem.patientName}</p>
                  <p className="text-xs text-rose-600 mt-0.5">
                    {deleteConfirmItem.docType === 'receita' ? 'Receituário Clínico' : deleteConfirmItem.docType === 'exame' ? 'Pedido de Exame' : 'Atestado'}
                    {' • '}{new Date(deleteConfirmItem.signatureDate || deleteConfirmItem.date).toLocaleDateString('pt-BR')}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setDeleteConfirmItem(null)}
                    className="flex-1 border border-slate-200 text-slate-600 font-bold py-2.5 rounded-xl text-sm hover:bg-slate-50 transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={() => handleDeleteHistoryItem(deleteConfirmItem)}
                    className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-bold py-2.5 rounded-xl text-sm transition cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="h-4 w-4" /> Excluir
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* EDIT HISTORY ITEM MODAL */}
          {editingItem && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg p-7 border border-blue-100 relative">
                <button
                  onClick={() => { setEditingItem(null); setEditFields({}); }}
                  className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
                <div className="flex items-center gap-3 mb-5">
                  <div className="h-11 w-11 rounded-2xl bg-blue-100 flex items-center justify-center shrink-0">
                    <Pencil className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-base">Editar Registro</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{editingItem.patientName} • {editingItem.docType === 'receita' ? 'Receituário' : editingItem.docType === 'exame' ? 'Exame' : 'Atestado'}</p>
                  </div>
                </div>

                <div className="space-y-4">
                  {editingItem.docType === 'receita' && (
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block mb-1.5">Observações / Instruções</label>
                      <textarea
                        value={editFields.observations || ''}
                        onChange={e => setEditFields(prev => ({ ...prev, observations: e.target.value }))}
                        rows={4}
                        className="w-full bg-slate-50 border border-slate-200 focus:border-blue-500 rounded-xl px-3 py-2 text-sm text-slate-800 outline-none transition resize-none"
                        placeholder="Instruções de uso, alergias, contraindicações..."
                      />
                    </div>
                  )}
                  {editingItem.docType === 'exame' && (
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block mb-1.5">Indicações Clínicas</label>
                      <textarea
                        value={editFields.indications || ''}
                        onChange={e => setEditFields(prev => ({ ...prev, indications: e.target.value }))}
                        rows={4}
                        className="w-full bg-slate-50 border border-slate-200 focus:border-blue-500 rounded-xl px-3 py-2 text-sm text-slate-800 outline-none transition resize-none"
                        placeholder="Indicações clínicas do exame..."
                      />
                    </div>
                  )}
                  {editingItem.docType === 'atestado' && (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block mb-1.5">Motivo Clínico</label>
                          <input
                            type="text"
                            value={editFields.reason || ''}
                            onChange={e => setEditFields(prev => ({ ...prev, reason: e.target.value }))}
                            className="w-full bg-slate-50 border border-slate-200 focus:border-blue-500 rounded-xl px-3 py-2 text-sm text-slate-800 outline-none transition"
                            placeholder="Ex: Pós-operatório de exodontia"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block mb-1.5">Dias de Afastamento</label>
                          <input
                            type="number"
                            min={1}
                            max={30}
                            value={editFields.daysOfAbsence || 1}
                            onChange={e => setEditFields(prev => ({ ...prev, daysOfAbsence: Number(e.target.value) }))}
                            className="w-full bg-slate-50 border border-slate-200 focus:border-blue-500 rounded-xl px-3 py-2 text-sm text-slate-800 outline-none transition"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block mb-1.5">Corpo do Atestado</label>
                        <textarea
                          value={editFields.fullText || ''}
                          onChange={e => setEditFields(prev => ({ ...prev, fullText: e.target.value }))}
                          rows={5}
                          className="w-full bg-slate-50 border border-slate-200 focus:border-blue-500 rounded-xl px-3 py-2 text-sm text-slate-800 outline-none transition resize-none"
                          placeholder="Corpo completo do atestado..."
                        />
                      </div>
                    </>
                  )}
                  {editingItem.docType === 'encaminhamento' && (
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block mb-1.5">Motivo Clínico / Justificativa</label>
                      <textarea
                        value={editFields.clinicalReason || ''}
                        onChange={e => setEditFields(prev => ({ ...prev, clinicalReason: e.target.value }))}
                        rows={4}
                        className="w-full bg-slate-50 border border-slate-200 focus:border-blue-500 rounded-xl px-3 py-2 text-sm text-slate-800 outline-none transition resize-none"
                        placeholder="Edite o motivo clínico..."
                      />
                    </div>
                  )}
                </div>

                <div className="flex gap-2 mt-5">
                  <button
                    onClick={() => { setEditingItem(null); setEditFields({}); }}
                    className="flex-1 border border-slate-200 text-slate-600 font-bold py-2.5 rounded-xl text-sm hover:bg-slate-50 transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleSaveEditHistoryItem}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl text-sm transition cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Save className="h-4 w-4" /> Salvar Alterações
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 5. PUBLIC VALIDATOR PORTAL SIMULATION DECOMMISSIONED */}

          {/* 6. SCHEMAS DATABASE MYSQL DOCUMENTATION */}
          {activeTab === "mysql_doc" && <DatabaseTab />}

          {/* 7. CONTROLE DE ACESSO */}
          {activeTab === "controle_acesso" && isAdmin && (
            <AccessControlTab
              dentists={dentists}
              setDentists={setDentists}
              activeDentist={activeDentist}
              setActiveDentist={setActiveDentist}
            />
          )}

        </main>
      </div>

      {/* FIXED PRINT REVIEW CONTAINER OVERLAY */}
      {printDoc && (
        <PrescriptionPrint
          type={printDoc.type}
          document={printDoc.document}
          patient={printDoc.patient}
          dentist={activeDentist || { id: "1", name: "Dr. Rimsky Rocha Yoko", cro: "12345", croState: "AL", cpf: "", email: "", specialties: [] }}
          onClose={() => setPrintDoc(null)}
        />
      )}

      {/* CERTIFICATE A1 SIGNING MODAL */}
      {certSignItem && (
        <CertificateSignModal
          item={certSignItem}
          onClose={() => setCertSignItem(null)}
          onRefresh={loadDatabase}
        />
      )}

      {/* ITI ASSINAR.ITI.BR GUIDE MODAL */}
      

      {/* QUICK FLOATING MODAL FOR NEW PATIENTS CREATIONS */}
      {isPatientModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs flex justify-center items-center">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200/50">
            <div className="bg-slate-800 text-white p-5 flex justify-between items-center">
              <h3 className="font-bold text-sm md:text-lg flex items-center gap-2">
                <UserPlus className="h-5 w-5" /> Cadastrar Novo Paciente
              </h3>
              <button
                onClick={() => { setIsPatientModalOpen(false); setEditingPatientId(null); setNewPatientData({ name: "", cpf: "", phone: "" }); }}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-700 transition cursor-pointer"
              >
                <XIcon className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSavePatient} className="p-6 space-y-4">
              {patientError && (
                <div id="patient-registration-error" className="w-full bg-rose-950/20 text-rose-300 p-3 rounded-xl text-xs flex items-center gap-2 border border-rose-900/40">
                  <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
                  <span>{patientError}</span>
                </div>
              )}
              <div>
                <label className="text-[10px] uppercase tracking-wide font-bold text-gray-500 block mb-1">Nome Completo</label>
                <input
                  id="patient-name-input"
                  type="text"
                  required
                  value={newPatientData.name}
                  onChange={(e) => setNewPatientData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Nome do Paciente"
                  className="w-full bg-slate-50 border border-slate-200 focus:border-red-500 rounded-xl p-2.5 text-xs text-gray-800 focus:bg-white outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] uppercase tracking-wide font-bold text-gray-500 block mb-1">C.P.F. (Opcional)</label>
                  <input
                    id="patient-cpf-input"
                    type="text"
                    maxLength={14}
                    value={newPatientData.cpf}
                    onChange={(e) => {
                      const formatted = formatCPF(e.target.value);
                      setNewPatientData(prev => ({ ...prev, cpf: formatted }));
                    }}
                    placeholder="Ex: 123.456.789-10"
                    className="w-full bg-slate-50 border border-slate-200 focus:border-red-500 rounded-xl p-2.5 text-xs text-gray-800 focus:bg-white outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-wide font-bold text-gray-500 block mb-1">Data de Nasc.</label>
                  <input
                    type="date"
                    value={newPatientData.birthDate}
                    onChange={(e) => setNewPatientData(prev => ({ ...prev, birthDate: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-red-500 rounded-xl p-2.5 text-xs text-slate-800 focus:bg-white outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] uppercase tracking-wide font-bold text-gray-500 block mb-1">Telefone / Celular</label>
                  <input
                    type="text"
                    value={newPatientData.phone}
                    onChange={(e) => setNewPatientData(prev => ({ ...prev, phone: e.target.value }))}
                    placeholder="(82) 99999-9999"
                    className="w-full bg-slate-50 border border-slate-200 focus:border-red-500 rounded-xl p-2.5 text-xs text-gray-800 focus:bg-white outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-wide font-bold text-gray-500 block mb-1">E-mail</label>
                  <input
                    type="email"
                    value={newPatientData.email}
                    onChange={(e) => setNewPatientData(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="paciente@provedor.com"
                    className="w-full bg-slate-50 border border-slate-200 focus:border-red-500 rounded-xl p-2.5 text-xs text-gray-800 focus:bg-white outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] uppercase tracking-wide font-bold text-gray-500 block mb-1">Endereço Residencial</label>
                <input
                  type="text"
                  value={newPatientData.address}
                  onChange={(e) => setNewPatientData(prev => ({ ...prev, address: e.target.value }))}
                  placeholder="Rua, Número, Bairro, CEP"
                  className="w-full bg-slate-50 border border-slate-200 focus:border-red-500 rounded-xl p-2.5 text-xs text-gray-800 focus:bg-white outline-none"
                />
              </div>

              <div className="pt-4 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => { setIsPatientModalOpen(false); setEditingPatientId(null); setNewPatientData({ name: "", cpf: "", phone: "" }); }}
                  className="text-slate-500 hover:bg-slate-100 font-semibold py-2 px-4 rounded-xl text-xs transition cursor-pointer"
                >
                  Cancelar
                </button>
                
                <button
                  type="submit"
                  className="bg-red-650 hover:bg-red-700 text-white font-bold py-2 px-5 rounded-xl text-xs transition shadow-md shadow-red-700/10 cursor-pointer"
                >
                  Confirmar Cadastro
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QUICK FLOATING MODAL FOR NEW DENTIST CREATION */}
      {isDentistModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs flex justify-center items-center">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200/50 animate-fade-in">
            <div className="bg-slate-800 text-white p-5 flex justify-between items-center">
              <h3 className="font-bold text-sm md:text-lg flex items-center gap-2 font-sans">
                <Award className="h-5 w-5 text-cyan-400" /> {editingDentistId ? "Editar Cirurgião-Dentista" : "Cadastrar Cirurgião-Dentista"}
              </h3>
              <button
                onClick={() => { setIsDentistModalOpen(false); setEditingDentistId(null); setNewDentistData({ name: "Dr. ", cro: "", croState: "AL", cpf: "", email: "", specialties: "" }); }}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-700 transition cursor-pointer"
              >
                <XIcon className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDentist} className="p-6 space-y-4">
              {dentistError && (
                <div id="dentist-registration-error" className="w-full bg-rose-950/20 text-rose-300 p-3 rounded-xl text-xs flex items-center gap-2 border border-rose-900/40">
                  <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
                  <span>{dentistError}</span>
                </div>
              )}
              
              <div>
                <label className="text-[10px] uppercase tracking-wide font-bold text-gray-500 block mb-1">Nome Completo do Cirurgião-Dentista</label>
                <input
                  id="dentist-name-input"
                  type="text"
                  required
                  value={newDentistData.name}
                  onChange={(e) => setNewDentistData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Ex: Dr. Roberta Rocha Vasconcelos"
                  className="w-full bg-slate-50 border border-slate-200 focus:border-cyan-500 rounded-xl p-2.5 text-xs text-gray-800 focus:bg-white outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="text-[10px] uppercase tracking-wide font-bold text-gray-500 block mb-1">Inscrição CRO</label>
                  <input
                    id="dentist-cro-input"
                    type="text"
                    required
                    value={newDentistData.cro}
                    onChange={(e) => setNewDentistData(prev => ({ ...prev, cro: e.target.value }))}
                    placeholder="Ex: 12345"
                    className="w-full bg-slate-50 border border-slate-200 focus:border-cyan-500 rounded-xl p-2.5 text-xs text-gray-800 focus:bg-white outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-wide font-bold text-gray-500 block mb-1">UF (Estado)</label>
                  <select
                    value={newDentistData.croState}
                    onChange={(e) => setNewDentistData(prev => ({ ...prev, croState: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-cyan-500 rounded-xl p-2.5 text-xs text-slate-800 focus:bg-white outline-none cursor-pointer"
                  >
                    {["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"].map((uf) => (
                      <option key={uf} value={uf}>{uf}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] uppercase tracking-wide font-bold text-gray-500 block mb-1">C.P.F. (Opcional)</label>
                  <input
                    id="dentist-cpf-input"
                    type="text"
                    maxLength={14}
                    value={newDentistData.cpf}
                    onChange={(e) => {
                      const formatted = formatCPF(e.target.value);
                      setNewDentistData(prev => ({ ...prev, cpf: formatted }));
                    }}
                    placeholder="Ex: 123.456.789-10"
                    className="w-full bg-slate-50 border border-slate-200 focus:border-cyan-500 rounded-xl p-2.5 text-xs text-gray-800 focus:bg-white outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-wide font-bold text-gray-500 block mb-1">E-mail de Contato</label>
                  <input
                    type="email"
                    required
                    value={newDentistData.email}
                    onChange={(e) => setNewDentistData(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="dentista@consultorio.com.br"
                    className="w-full bg-slate-50 border border-slate-200 focus:border-cyan-500 rounded-xl p-2.5 text-xs text-gray-800 focus:bg-white outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] uppercase tracking-wide font-bold text-gray-500 block mb-1">Especialidades (Apenas separadas por vírgula)</label>
                <input
                  type="text"
                  value={newDentistData.specialties}
                  onChange={(e) => setNewDentistData(prev => ({ ...prev, specialties: e.target.value }))}
                  placeholder="Ex: Implantodontia, Ortodontia, Estética Dental"
                  className="w-full bg-slate-50 border border-slate-200 focus:border-cyan-500 rounded-xl p-2.5 text-xs text-gray-800 focus:bg-white outline-none"
                />
              </div>

              <div className="pt-4 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => { setIsDentistModalOpen(false); setEditingDentistId(null); setNewDentistData({ name: "Dr. ", cro: "", croState: "AL", cpf: "", email: "", specialties: "" }); }}
                  className="text-slate-500 hover:bg-slate-100 font-semibold py-2 px-4 rounded-xl text-xs transition cursor-pointer"
                >
                  Cancelar
                </button>
                
                <button
                  type="submit"
                  className="bg-cyan-600 hover:bg-cyan-500 text-white font-bold py-2 px-5 rounded-xl text-xs transition shadow-md shadow-cyan-600/10 cursor-pointer"
                >
                  Salvar Cadastro
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

// ============================================================
// CERTIFICATE A1 SIGNING MODAL
// ============================================================

export interface CertSignItem {
  id: string | number;
  patientName: string;
  docType: 'receita' | 'exame' | 'atestado';
  date?: string;
}

function CertificateSignModal({ item, onClose, onRefresh }: { item: CertSignItem; onClose: () => void; onRefresh?: () => void }) {
  type ModalStep = 'position' | 'sign' | 'done';
  const [step, setStep]         = useState<ModalStep>('position');
  const [pfxFile, setPfxFile]   = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd]   = useState(false);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState<string | null>(null);
  const [signedPdfBase64, setSignedPdfBase64] = useState<string | null>(null);
  const [signatureDate, setSignatureDate]     = useState<string | null>(null);

  // PDF.js preview state
  const canvasRef   = React.useRef<HTMLCanvasElement>(null);
  const pdfDocRef   = React.useRef<any>(null);
  const renderScale = React.useRef(1);
  const [canvasWH, setCanvasWH] = useState({ w: 0, h: 0 });
  const [pdfWH,    setPdfWH]    = useState({ w: 0, h: 0 });
  const [totalPages, setTotalPages] = useState(0);
  const [curPage,    setCurPage]    = useState(1);
  const [pdfLoading, setPdfLoading] = useState(true);
  const [pdfError,   setPdfError]   = useState(false);

  // Signature placement
  type SigPos = { page: number; x: number; y: number; width: number; height: number } | null;
  const [sigPos,   setSigPos]   = useState<SigPos>(null);
  const [sigSize,  setSigSize]  = useState<'sm'|'md'|'lg'>('md');
  const sigSizes = { sm: { w: 140, h: 56 }, md: { w: 200, h: 80 }, lg: { w: 270, h: 100 } };
  const [dragging, setDragging] = useState(false);
  const dragOffRef = React.useRef({ x: 0, y: 0 });

  const docLabel = item.docType === 'receita' ? 'Receituário' : item.docType === 'exame' ? 'Pedido de Exame' : 'Atestado';

  // PDF.js helpers
  const loadPdfJs2 = (): Promise<any> => new Promise((res, rej) => {
    if ((window as any).pdfjsLib) { res((window as any).pdfjsLib); return; }
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    s.onload = () => { const lib = (window as any).pdfjsLib; lib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; res(lib); };
    s.onerror = rej; document.head.appendChild(s);
  });

  const renderPage2 = React.useCallback(async (pdfDoc: any, pageNum: number) => {
    if (!pdfDoc) return;
    try {
      const page = await pdfDoc.getPage(pageNum);
      const vp1 = page.getViewport({ scale: 1 });
      const maxW = Math.min(560, window.innerWidth - 80);
      const scale = maxW / vp1.width;
      renderScale.current = scale;
      const vp = page.getViewport({ scale });
      setPdfWH({ w: vp1.width, h: vp1.height });
      setCanvasWH({ w: Math.round(vp.width), h: Math.round(vp.height) });
      
      const canvas = canvasRef.current;
      if (!canvas) {
        // Retry rendering in next tick if canvas isn't mounted yet
        setTimeout(() => {
          if (canvasRef.current && pdfDocRef.current) {
            renderPage2(pdfDocRef.current, pageNum);
          }
        }, 50);
        return;
      }
      
      canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
    } catch (e) {
      console.error("Error rendering page in CertificateSignModal:", e);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/preview-documento/${item.docType}/${item.id}`);
        if (!res.ok) throw new Error();
        const data = await res.json();
        const bytes = atob(data.pdfBase64);
        const ab = new Uint8Array(bytes.length);
        for (let i = 0; i < bytes.length; i++) ab[i] = bytes.charCodeAt(i);
        const lib = await loadPdfJs2();
        if (cancelled) return;
        const pdf = await lib.getDocument({ data: ab.buffer }).promise;
        if (cancelled) return;
        pdfDocRef.current = pdf;
        setTotalPages(pdf.numPages);
        await renderPage2(pdf, 1);
        setPdfLoading(false);
      } catch (err) {
        if (!cancelled) {
          setPdfLoading(false);
          setPdfError(true);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [item.docType, item.id, renderPage2]);

  useEffect(() => {
    if (!pdfLoading && pdfDocRef.current) {
      renderPage2(pdfDocRef.current, curPage);
    }
  }, [curPage, pdfLoading, renderPage2]);

  const canvasToPdf2 = (cx: number, cy: number) => ({
    px: cx / renderScale.current,
    py: (canvasWH.h - cy) / renderScale.current,
  });
  const pdfToOverlay2 = (pdfX: number, pdfY: number, h: number) => ({
    left: pdfX * renderScale.current,
    top:  canvasWH.h - (pdfY + h) * renderScale.current,
  });

  const handleCanvasClick2 = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragging) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const { px, py } = canvasToPdf2(e.clientX - rect.left, e.clientY - rect.top);
    const { w, h } = sigSizes[sigSize];
    setSigPos({ page: curPage, x: Math.max(0, Math.min(px - w/2, pdfWH.w - w)), y: Math.max(0, Math.min(py - h/2, pdfWH.h - h)), width: w, height: h });
  };

  const handleSign = async () => {
    if (!pfxFile)  { setError('Selecione o arquivo .pfx do seu certificado digital.'); return; }
    if (!password) { setError('Digite a senha do certificado.'); return; }
    setError(null); setLoading(true);
    try {
      const pfxBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string).split(',')[1] || reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(pfxFile!);
      });
      const resolvedType = item.docType;
      const body: any = { docType: resolvedType, documentId: String(item.id), pfxBase64, pfxPassword: password };
      if (sigPos) body.sigPosition = sigPos;
      const res = await fetch('/api/assinar-certificado', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Erro ao assinar o documento.');
      setSignedPdfBase64(data.pdfBase64);
      setSignatureDate(data.signatureDate);
      setStep('done');
      if (onRefresh) onRefresh();
    } catch (err: any) {
      console.error("Erro durante assinatura no CertificateSignModal:", err);
      setError(err.message || 'Erro desconhecido.');
    } finally { setLoading(false); }
  };

  const handleDownload = () => {
    if (!signedPdfBase64) return;
    const bytes = atob(signedPdfBase64); const arr = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([arr], { type: 'application/pdf' }));
    const a = document.createElement('a');
    a.href = url; a.download = `${item.docType}-${item.patientName.replace(/\s+/g, '-')}-assinado.pdf`; a.click();
    URL.revokeObjectURL(url);
  };

  const overlay = sigPos ? pdfToOverlay2(sigPos.x, sigPos.y, sigPos.height) : null;
  const boxW = sigPos ? sigPos.width * renderScale.current : 0;
  const boxH = sigPos ? sigPos.height * renderScale.current : 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full overflow-hidden border border-slate-200/50 flex flex-col" style={{ maxWidth: step === 'position' ? '680px' : '440px', maxHeight: '90vh' }}>

        {/* Header */}
        <div className="bg-[#133052] text-white p-5 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center">
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider">
                {step === 'position' ? 'Posicionar Carimbo' : step === 'sign' ? 'Assinatura Digital' : 'Assinado!'}
              </p>
              <p className="text-[10px] text-slate-300">{docLabel} — {item.patientName}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition cursor-pointer">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        {/* Steps indicator */}
        {step !== 'done' && (
          <div className="flex bg-slate-50 border-b border-slate-100 shrink-0">
            {(['position', 'sign'] as ModalStep[]).map((s, idx) => (
              <div key={s} className={`flex-1 py-2.5 text-center text-[10px] font-bold transition ${step === s ? 'text-[#133052] border-b-2 border-[#133052]' : 'text-slate-400'}`}>
                {idx + 1}. {s === 'position' ? 'Posicionar Carimbo' : 'Assinar'}
              </div>
            ))}
          </div>
        )}

        <div className="p-5 space-y-4 overflow-y-auto flex-1">

          {/* STEP: POSITION */}
          {step === 'position' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500">Clique no documento para posicionar o carimbo. Arraste para mover.</p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tamanho:</span>
                {(['sm','md','lg'] as const).map(s => (
                  <button key={s} onClick={() => { setSigSize(s); setSigPos(null); }}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${sigSize===s?'bg-[#133052] text-white':'bg-slate-100 text-slate-500 hover:text-slate-800'}`}>
                    {s==='sm'?'Pequeno':s==='md'?'Médio':'Grande'}
                  </button>
                ))}
                {totalPages > 1 && (
                  <div className="flex items-center gap-1.5 ml-auto">
                    <button onClick={() => setCurPage(p => Math.max(1,p-1))} disabled={curPage===1} className="text-slate-400 hover:text-slate-700 disabled:opacity-30 p-1 rounded bg-slate-100 cursor-pointer">
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6"/></svg>
                    </button>
                    <span className="text-[10px] text-slate-400 font-mono">{curPage}/{totalPages}</span>
                    <button onClick={() => setCurPage(p => Math.min(totalPages,p+1))} disabled={curPage===totalPages} className="text-slate-400 hover:text-slate-700 disabled:opacity-30 p-1 rounded bg-slate-100 cursor-pointer">
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6"/></svg>
                    </button>
                  </div>
                )}
              </div>

              {/* PDF Canvas */}
              <div className="rounded-xl border border-slate-200 bg-slate-100 overflow-auto"
                style={{ maxHeight: '50vh' }}
                onMouseMove={e => {
                  if (!dragging || !sigPos) return;
                  const { w, h } = sigSizes[sigSize];
                  const canv = canvasRef.current;
                  if (!canv) return;
                  const rect = canv.getBoundingClientRect();
                  const overlayLeft = e.clientX - rect.left - dragOffRef.current.x;
                  const overlayTop  = e.clientY - rect.top  - dragOffRef.current.y;
                  const newX = overlayLeft / renderScale.current;
                  const newY = (canvasWH.h - overlayTop) / renderScale.current - h;
                  setSigPos({ ...sigPos, x: Math.max(0, Math.min(newX, pdfWH.w - w)), y: Math.max(0, Math.min(newY, pdfWH.h - h)) });
                }}
                onMouseUp={() => setDragging(false)}
                onMouseLeave={() => setDragging(false)}>
                {pdfLoading && <div className="flex items-center justify-center h-48 text-slate-400 text-sm">Carregando documento...</div>}
                {pdfError  && <div className="flex items-center justify-center h-48 text-slate-400 text-sm">Não foi possível carregar o preview.</div>}
                <div className="inline-block relative" style={{ cursor: dragging ? 'grabbing' : 'crosshair', display: pdfLoading || pdfError ? 'none' : 'inline-block' }}>
                  <canvas ref={canvasRef} onClick={handleCanvasClick2} className="block rounded-xl shadow"/>
                  {sigPos && overlay && (
                    <div className="absolute pointer-events-auto"
                      style={{ left: overlay.left, top: overlay.top, width: boxW, height: boxH, cursor: 'grab' }}
                      onMouseDown={e => {
                        e.stopPropagation();
                        const canv = canvasRef.current;
                        if (!canv) return;
                        const rect = canv.getBoundingClientRect();
                        dragOffRef.current = {
                          x: e.clientX - rect.left - overlay.left,
                          y: e.clientY - rect.top - overlay.top
                        };
                        setDragging(true);
                      }}>
                      <div className="w-full h-full rounded border-2 border-dashed border-indigo-500 bg-indigo-500/15 flex flex-col justify-between p-1 overflow-hidden select-none">
                        <div className="pl-2">
                          <p className="text-indigo-200 font-bold leading-none" style={{ fontSize: Math.max(7, boxH*0.15)+'px' }}>Assinado Digitalmente</p>
                          <p className="text-indigo-400 leading-none mt-0.5" style={{ fontSize: Math.max(5, boxH*0.10)+'px' }}>ICP-Brasil</p>
                        </div>
                        <p className="text-indigo-500 text-right" style={{ fontSize: Math.max(5, boxH*0.08)+'px' }}>arrastar</p>
                      </div>
                    </div>
                  )}
                  {!sigPos && !pdfLoading && !pdfError && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="bg-slate-900/60 backdrop-blur-sm border border-slate-600/40 rounded-xl px-4 py-2.5 text-center">
                        <p className="text-white font-bold text-xs">Clique para posicionar o carimbo</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button onClick={() => setStep('sign')} className="flex-1 border border-slate-200 text-slate-500 hover:text-slate-700 font-semibold py-2.5 rounded-xl text-xs transition cursor-pointer hover:bg-slate-50">
                  Sem carimbo visual
                </button>
                <button onClick={() => setStep('sign')} disabled={!sigPos && !pdfError}
                  className="flex-1 bg-[#133052] hover:bg-[#1a4570] disabled:opacity-40 text-white font-bold py-2.5 rounded-xl text-xs transition cursor-pointer active:scale-[0.98]">
                  {sigPos ? 'Usar esta posição →' : pdfError ? 'Prosseguir →' : 'Clique no documento primeiro'}
                </button>
              </div>
            </div>
          )}

          {/* STEP: SIGN */}
          {step === 'sign' && (
            <>
              <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-3.5 flex items-start gap-3">
                <div className="h-8 w-8 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                </div>
                <div>
                  <p className="text-xs font-bold text-indigo-800">{docLabel}</p>
                  <p className="text-[11px] text-indigo-700 mt-0.5">Paciente: <strong>{item.patientName}</strong></p>
                  {sigPos && <p className="text-[10px] text-indigo-500 mt-0.5">Carimbo na página {sigPos.page}</p>}
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block mb-1">Arquivo do Certificado (.pfx)</label>
                <label className={`flex items-center gap-3 border-2 border-dashed rounded-xl p-3.5 cursor-pointer transition ${pfxFile ? 'border-indigo-300 bg-indigo-50' : 'border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50'}`}>
                  <svg viewBox="0 0 24 24" className={`h-8 w-8 shrink-0 ${pfxFile ? 'text-indigo-600' : 'text-slate-400'}`} fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                  <div className="flex-1 min-w-0">
                    {pfxFile ? <><p className="text-sm font-bold text-indigo-800 truncate">{pfxFile.name}</p><p className="text-[10px] text-indigo-600">{(pfxFile.size/1024).toFixed(1)} KB</p></>
                              : <><p className="text-sm font-semibold text-slate-600">Clique para selecionar</p><p className="text-[10px] text-slate-400">Arquivo .pfx ou .p12</p></>}
                  </div>
                  <input type="file" accept=".pfx,.p12" className="hidden" onChange={e => { setPfxFile(e.target.files?.[0] || null); setError(null); }}/>
                </label>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block mb-1">Senha do Certificado</label>
                <div className="relative">
                  <input type={showPwd?'text':'password'} value={password}
                    onChange={e => { setPassword(e.target.value); setError(null); }}
                    onKeyDown={e => e.key === 'Enter' && handleSign()}
                    placeholder="Senha do arquivo .pfx"
                    className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-400 rounded-xl px-3 py-2.5 text-sm text-slate-800 outline-none transition pr-10"/>
                  <button type="button" onClick={() => setShowPwd(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer">
                    {showPwd
                      ? <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                      : <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>}
                  </button>
                </div>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-[11px] text-amber-800">
                <p className="font-bold mb-1">⚠️ Aviso de segurança</p>
                <p>O arquivo .pfx é enviado ao servidor local da sua clínica apenas para assinar o documento. <strong>Não é armazenado</strong> após o uso.</p>
              </div>
              {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs p-3 rounded-xl flex items-start gap-2">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                  {error}
                </div>
              )}
              <div className="flex gap-2 pt-2">
                <button onClick={() => setStep('position')} className="px-4 py-3 border border-slate-200 text-slate-500 font-semibold rounded-xl text-xs transition cursor-pointer hover:bg-slate-50">
                  ← Voltar
                </button>
                <button onClick={handleSign} disabled={loading}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold py-3 rounded-xl text-sm transition cursor-pointer flex items-center justify-center gap-2">
                  {loading ? <><span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></span> Assinando...</>
                           : <><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg> Gerar e Assinar PDF</>}
                </button>
              </div>
            </>
          )}

          {/* STEP: DONE */}
          {step === 'done' && (
            <div className="space-y-4 text-center py-2">
              <div className="flex flex-col items-center gap-3">
                <div className="h-16 w-16 rounded-full bg-emerald-100 flex items-center justify-center">
                  <svg viewBox="0 0 24 24" className="h-9 w-9 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                </div>
                <div>
                  <h4 className="font-bold text-slate-800 text-base">PDF assinado com sucesso!</h4>
                  <p className="text-sm text-slate-500 mt-1">Assinatura digital PKCS#7 com certificado ICP-Brasil.</p>
                  {sigPos && <p className="text-[11px] text-indigo-500 mt-0.5">Carimbo visual inserido na página {sigPos.page}</p>}
                  {signatureDate && <p className="text-[11px] text-slate-400 mt-0.5">{new Date(signatureDate).toLocaleString('pt-BR')}</p>}
                </div>
              </div>
              <button onClick={handleDownload}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl text-sm transition cursor-pointer flex items-center justify-center gap-2">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4m4-5l5 5 5-5m-5 5V3"/></svg>
                Baixar PDF Assinado
              </button>
              <div className="bg-[#f4f7fa] border border-[#133052]/15 rounded-xl p-3.5 text-left text-xs space-y-1.5">
                <p className="font-bold text-[#133052]">Validar a assinatura:</p>
                <p className="text-slate-600">Abra no Adobe Reader ou envie para:</p>
                <a href="https://validar.iti.gov.br" target="_blank" rel="noopener noreferrer" className="font-mono font-bold text-[#133052] hover:underline block">🔗 validar.iti.gov.br</a>
              </div>
              <button onClick={onClose} className="w-full border border-slate-200 text-slate-600 font-semibold py-2.5 rounded-xl text-sm hover:bg-slate-50 transition cursor-pointer">Fechar</button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

// ============================================================
// ITI SIGN GUIDE MODAL — Fluxo real via assinar.iti.br
// ============================================================
function XIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <line x1="18" y1="6" x2="6" y2="18"></line>
      <line x1="6" y1="6" x2="18" y2="18"></line>
    </svg>
  );
}


// ============================================================
// EXTERNAL DOCUMENT SIGNING TAB
// Upload any PDF + A1 certificate → download signed PDF
// ============================================================

function ExternalSignTab() {
  type Step = 'upload' | 'position' | 'certify' | 'done';
  const [step, setStep]           = React.useState<Step>('upload');
  const [pdfFile, setPdfFile]     = React.useState<File | null>(null);
  const [pfxFile, setPfxFile]     = React.useState<File | null>(null);
  const [password, setPassword]   = React.useState('');
  const [showPwd, setShowPwd]     = React.useState(false);
  const [loading, setLoading]     = React.useState(false);
  const [error, setError]         = React.useState<string | null>(null);
  const [signedB64, setSignedB64] = React.useState<string | null>(null);
  const [signedDate, setSignedDate] = React.useState<string | null>(null);
  // Save-to-history state (must be at top level, not after conditional returns)
  const [savePatient, setSavePatient]   = React.useState('');
  const [saveNote,    setSaveNote]      = React.useState('');
  const [saveLoading, setSaveLoading]   = React.useState(false);
  const [savedToHist, setSavedToHist]   = React.useState(false);
  const [savedData,   setSavedData]     = React.useState<any>(null);
  const [savedHistId, setSavedHistId]   = React.useState<string | null>(null);
  const [histPatient, setHistPatient]   = React.useState('');
  const [histNote,    setHistNote]      = React.useState('');
  const [signedName, setSignedName] = React.useState('');
  const [pdfDrag, setPdfDrag]     = React.useState(false);
  const [pfxDrag, setPfxDrag]     = React.useState(false);

  // PDF.js state
  const canvasRef   = React.useRef<HTMLCanvasElement>(null);
  const pdfDocRef   = React.useRef<any>(null);
  const renderScale = React.useRef(1);
  const [totalPages, setTotalPages] = React.useState(0);
  const [curPage,    setCurPage]    = React.useState(1);
  const [canvasWH,   setCanvasWH]   = React.useState({ w: 0, h: 0 });  // canvas pixels
  const [pdfWH,      setPdfWH]      = React.useState({ w: 0, h: 0 });  // PDF points

  // Signature position in PDF points
  type SigPos = { page: number; x: number; y: number; width: number; height: number } | null;
  const [sigPos, setSigPos]     = React.useState<SigPos>(null);
  const [sigSize, setSigSize]   = React.useState<'sm'|'md'|'lg'>('md');
  const sigSizes = { sm: { w: 140, h: 56 }, md: { w: 200, h: 80 }, lg: { w: 270, h: 100 } };

  // Drag state (overlay div dragging)
  const [dragging,   setDragging]   = React.useState(false);
  const dragOffRef = React.useRef({ x: 0, y: 0 }); // offset in canvas pixels from overlay top-left to mouse

  // ---- PDF.js helpers ----
  const loadPdfJs = (): Promise<any> => new Promise((res, rej) => {
    if ((window as any).pdfjsLib) { res((window as any).pdfjsLib); return; }
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    s.onload = () => {
      const lib = (window as any).pdfjsLib;
      lib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      res(lib);
    };
    s.onerror = rej;
    document.head.appendChild(s);
  });

  const renderPage = React.useCallback(async (pdfDoc: any, pageNum: number) => {
    const page = await pdfDoc.getPage(pageNum);
    const vp1  = page.getViewport({ scale: 1 });
    const maxW = Math.min(660, window.innerWidth - 64);
    const scale = maxW / vp1.width;
    renderScale.current = scale;
    const vp = page.getViewport({ scale });
    setPdfWH({ w: vp1.width, h: vp1.height });
    setCanvasWH({ w: Math.round(vp.width), h: Math.round(vp.height) });
    const canvas = canvasRef.current!;
    canvas.width  = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
  }, []);

  const handleProceedToPosition = async () => {
    setError(null);
    setStep('position');
    try {
      const ab = await pdfFile!.arrayBuffer();
      const lib = await loadPdfJs();
      const pdf = await lib.getDocument({ data: ab }).promise;
      pdfDocRef.current = pdf;
      setTotalPages(pdf.numPages);
      setCurPage(1);
      await renderPage(pdf, 1);
    } catch {
      // PDF.js failed (e.g., network issue) → skip to certify
      setStep('certify');
    }
  };

  React.useEffect(() => {
    if (step === 'position' && pdfDocRef.current) {
      renderPage(pdfDocRef.current, curPage);
      setSigPos(null);
    }
  }, [curPage, step, renderPage]);

  // Convert canvas click to PDF point coordinates
  const canvasToPdf = (cx: number, cy: number) => ({
    px: cx / renderScale.current,
    py: (canvasWH.h - cy) / renderScale.current,
  });

  // Convert PDF point to overlay div style (top-left of the box)
  const pdfToOverlay = (pdfX: number, pdfY: number, h: number) => ({
    left: pdfX * renderScale.current,
    top:  canvasWH.h - (pdfY + h) * renderScale.current,
  });

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragging) return;
    const rect = canvasRef.current!.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const { px, py } = canvasToPdf(cx, cy);
    const { w, h } = sigSizes[sigSize];
    const bx = Math.max(0, Math.min(px - w / 2, pdfWH.w - w));
    const by = Math.max(0, Math.min(py - h / 2, pdfWH.h - h));
    setSigPos({ page: curPage, x: bx, y: by, width: w, height: h });
  };

  const handleOverlayMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!sigPos) return;
    const { left, top } = pdfToOverlay(sigPos.x, sigPos.y, sigPos.height);
    dragOffRef.current = { x: e.clientX - left, y: e.clientY - top };
    setDragging(true);
  };

  const handleContainerMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragging || !sigPos) return;
    const rect = canvasRef.current!.getBoundingClientRect();
    const overlayLeft = e.clientX - dragOffRef.current.x;
    const overlayTop  = e.clientY - dragOffRef.current.y;
    // overlayTop → pdfY: pdfY = (canvasH - overlayTop) / scale - height
    const { w, h } = sigSizes[sigSize];
    const newPdfX = overlayLeft / renderScale.current;
    const newPdfY = (canvasWH.h - overlayTop) / renderScale.current - h;
    setSigPos({
      ...sigPos,
      x: Math.max(0, Math.min(newPdfX, pdfWH.w - w)),
      y: Math.max(0, Math.min(newPdfY, pdfWH.h - h)),
    });
  };

  const handleContainerMouseUp = () => setDragging(false);

  const toBase64 = (file: File): Promise<string> => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => { const s = r.result as string; res(s.split(',')[1] || s); };
    r.onerror = rej; r.readAsDataURL(file);
  });

  const handleSign = async () => {
    if (!pdfFile)  { setError('Selecione o documento PDF.'); return; }
    if (!pfxFile)  { setError('Selecione o arquivo .pfx.'); return; }
    if (!password) { setError('Digite a senha do certificado.'); return; }
    setError(null); setLoading(true);
    try {
      const [pdfB64, pfxB64] = await Promise.all([toBase64(pdfFile), toBase64(pfxFile)]);
      const body: any = { pdfBase64: pdfB64, pfxBase64: pfxB64, pfxPassword: password, filename: pdfFile.name };
      if (sigPos) body.sigPosition = sigPos;
      const res = await fetch('/api/assinar-documento-externo', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Erro ao assinar.');
      const finalName = pdfFile.name.replace(/\.pdf$/i, '') + '-assinado.pdf';
      setSignedB64(data.pdfBase64);
      setSignedDate(data.signatureDate);
      setSignedName(finalName);
      // Auto-save to history
      try {
        const saveRes = await fetch('/api/salvar-doc-externo', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: finalName,
            signedDocPath: data.signedDocPath || null,
            signedAt: data.signatureDate,
            patientName: histPatient || null,
            note: histNote || null,
          }),
        });
        if (saveRes.ok) { const saved = await saveRes.json(); setSavedHistId(saved.id); }
      } catch { /* silent — history save is non-blocking */ }
      setStep('done');
    } catch (err: any) { setError((err as any).message || 'Erro desconhecido.'); }
    finally { setLoading(false); }
  };

  const handleDownload = () => {
    if (!signedB64) return;
    const bytes = atob(signedB64); const arr = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([arr], { type: 'application/pdf' }));
    Object.assign(document.createElement('a'), { href: url, download: signedName }).click();
    URL.revokeObjectURL(url);
  };

  const reset = () => {
    setPdfFile(null); setPfxFile(null); setPassword(''); setSignedB64(null);
    setSignedDate(null); setError(null); setSigPos(null); setStep('upload');
    pdfDocRef.current = null;
  };

  const UpZone = ({ accept, file, drag, onDO, onDL, onDrop, onChange, path, label, hint, color }: any) => {
    const a = color==='rose' ? 'border-rose-500/60 bg-rose-500/8' : 'border-indigo-500/60 bg-indigo-500/8';
    const f = color==='rose' ? 'border-rose-500/40 bg-rose-500/5' : 'border-indigo-500/40 bg-indigo-500/5';
    const ic = color==='rose' ? 'text-rose-400' : 'text-indigo-400';
    const nc = color==='rose' ? 'text-rose-300' : 'text-indigo-300';
    return (
      <label className={`flex items-center gap-4 border-2 border-dashed rounded-2xl p-5 cursor-pointer transition-all ${drag?a:file?f:'border-slate-700 hover:border-slate-500 bg-slate-900/20'}`}
        onDragOver={e=>{e.preventDefault();onDO();}} onDragLeave={onDL}
        onDrop={e=>{e.preventDefault();const f=e.dataTransfer.files?.[0];if(f)onDrop(f);}}>
        <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 ${file?'bg-'+color+'-500/20':'bg-slate-800/60'}`}>
          <svg viewBox="0 0 24 24" className={`h-6 w-6 ${file?ic:'text-slate-500'}`} fill="none" stroke="currentColor" strokeWidth="1.5"><path d={path}/></svg>
        </div>
        <div className="flex-1 min-w-0">
          {file ? <><p className={`text-sm font-bold ${nc} truncate`}>{file.name}</p><p className={`text-[11px] text-${color}-500 mt-0.5`}>{(file.size/1024).toFixed(1)} KB</p></>
                : <><p className="text-sm font-semibold text-slate-300">{label}</p><p className="text-[11px] text-slate-500 mt-0.5">{hint}</p></>}
        </div>
        {file && <div className={`h-7 w-7 rounded-full bg-${color}-500/20 flex items-center justify-center shrink-0`}><svg viewBox="0 0 24 24" className={`h-4 w-4 text-${color}-400`} fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 13l4 4L19 7"/></svg></div>}
        <input type="file" accept={accept} className="hidden" onChange={e=>{const f=e.target.files?.[0];if(f)onChange(f);}}/>
      </label>
    );
  };

  // ── STEP: UPLOAD ─────────────────────────────────────────────────────────
  if (step === 'upload') return (
    <div className="space-y-5">
      <div className="bg-gradient-to-br from-[#0e1520] via-[#101828] to-[#0c1420] rounded-3xl border border-indigo-900/40 p-7 shadow-2xl">
        <div className="flex items-start gap-5">
          <div className="h-14 w-14 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center shrink-0"><Lock className="h-7 w-7 text-indigo-400"/></div>
          <div>
            <h2 className="text-xl font-bold text-white">Assinar Documento PDF</h2>
            <p className="text-sm text-slate-400 mt-1 max-w-xl leading-relaxed">Assine digitalmente qualquer PDF com Certificado A1 ICP-Brasil (<span className="text-indigo-300 font-semibold">PKCS#7</span>) e posicione o carimbo visual onde desejar no documento.</p>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-3 mt-6">
          {[['1','Selecione o PDF','Qualquer documento'],['2','Posicione o carimbo','Clique na página'],['3','Informe o certificado','Arquivo .pfx A1'],['4','Baixe assinado','Válido juridicamente']].map(([n,t,d])=>(
            <div key={n} className="bg-slate-900/50 rounded-xl p-3 border border-slate-800/50">
              <div className="h-6 w-6 rounded-lg bg-indigo-600 text-white text-[11px] font-black flex items-center justify-center mb-2">{n}</div>
              <p className="text-xs font-bold text-slate-200">{t}</p>
              <p className="text-[10px] text-slate-500 mt-0.5">{d}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="bg-[#0d1422] rounded-3xl border border-slate-800/60 p-6 space-y-4 shadow-xl">
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Documento PDF</p>
        <UpZone accept=".pdf" file={pdfFile} drag={pdfDrag} onDO={()=>setPdfDrag(true)} onDL={()=>setPdfDrag(false)}
          onDrop={f=>{setPdfFile(f);setPdfDrag(false);}} onChange={f=>{setPdfFile(f);}}
          path="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
          label="Clique ou arraste o PDF" hint="Qualquer documento em formato PDF" color="rose"/>
        <button onClick={handleProceedToPosition} disabled={!pdfFile}
          className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold py-3.5 rounded-xl text-sm transition cursor-pointer flex items-center justify-center gap-2 active:scale-[0.98] shadow-lg shadow-indigo-500/20">
          Continuar → Posicionar Assinatura
        </button>
      </div>
    </div>
  );

  // ── STEP: POSITION ───────────────────────────────────────────────────────
  if (step === 'position') {
    const overlay = sigPos ? pdfToOverlay(sigPos.x, sigPos.y, sigPos.height) : null;
    const boxW = sigPos ? sigPos.width  * renderScale.current : 0;
    const boxH = sigPos ? sigPos.height * renderScale.current : 0;
    return (
      <div className="space-y-4">
        {/* Header */}
        <div className="bg-[#0d1422] rounded-3xl border border-slate-800/60 p-5 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white">Posicionar Carimbo de Assinatura</h3>
              <p className="text-xs text-slate-400 mt-0.5">Clique no documento para posicionar o carimbo. Arraste para mover.</p>
            </div>
            <button onClick={()=>setStep('upload')} className="text-slate-400 hover:text-white text-xs border border-slate-700 hover:border-slate-500 px-3 py-1.5 rounded-lg transition cursor-pointer">← Voltar</button>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Tamanho:</span>
              {(['sm','md','lg'] as const).map(s=>(
                <button key={s} onClick={()=>{setSigSize(s);setSigPos(null);}}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${sigSize===s?'bg-indigo-600 text-white':'bg-slate-800 text-slate-400 hover:text-white'}`}>
                  {s==='sm'?'Pequeno':s==='md'?'Médio':'Grande'}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 ml-auto">
              {totalPages > 1 && (<>
                <button onClick={()=>setCurPage(p=>Math.max(1,p-1))} disabled={curPage===1} className="text-slate-400 hover:text-white disabled:opacity-30 p-1.5 rounded-lg bg-slate-800 cursor-pointer transition">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6"/></svg>
                </button>
                <span className="text-xs text-slate-400 font-mono">Pág. {curPage}/{totalPages}</span>
                <button onClick={()=>setCurPage(p=>Math.min(totalPages,p+1))} disabled={curPage===totalPages} className="text-slate-400 hover:text-white disabled:opacity-30 p-1.5 rounded-lg bg-slate-800 cursor-pointer transition">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6"/></svg>
                </button>
              </>)}
            </div>
          </div>
        </div>

        {/* Canvas area */}
        <div className="overflow-auto rounded-2xl border border-slate-700/50 bg-[#08111c] p-4"
          onMouseMove={handleContainerMouseMove} onMouseUp={handleContainerMouseUp}
          onMouseLeave={handleContainerMouseUp}>
          <div className="inline-block relative shadow-2xl" style={{ cursor: dragging ? 'grabbing' : 'crosshair' }}>
            <canvas ref={canvasRef} onClick={handleCanvasClick}
              className="block rounded-lg" style={{ display: 'block' }}/>

            {/* Signature overlay box */}
            {sigPos && overlay && (
              <div className="absolute pointer-events-auto"
                style={{ left: overlay.left, top: overlay.top, width: boxW, height: boxH, cursor: 'grab' }}
                onMouseDown={handleOverlayMouseDown}>
                <div className="w-full h-full rounded border-2 border-dashed border-indigo-400 bg-indigo-500/15 backdrop-blur-[1px] flex flex-col justify-between p-1.5 overflow-hidden select-none">
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-full absolute left-0 top-0 bg-indigo-500 rounded-l"/>
                    <div className="pl-2.5">
                      <p className="text-indigo-200 font-bold leading-none" style={{ fontSize: Math.max(7, boxH * 0.14) + 'px' }}>Assinado Digitalmente</p>
                      <p className="text-indigo-400 leading-none mt-0.5" style={{ fontSize: Math.max(6, boxH * 0.10) + 'px' }}>ICP-Brasil · PKCS#7</p>
                    </div>
                  </div>
                  <p className="text-indigo-500 text-right pl-2" style={{ fontSize: Math.max(5, boxH * 0.08) + 'px' }}>⠿ arrastar</p>
                </div>
              </div>
            )}

            {/* Click hint */}
            {!sigPos && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="bg-slate-900/70 backdrop-blur-sm border border-slate-600/50 rounded-2xl px-5 py-3 text-center">
                  <p className="text-white font-bold text-sm">Clique para posicionar o carimbo</p>
                  <p className="text-slate-400 text-[11px] mt-0.5">O carimbo aparecerá onde você clicar</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Buttons */}
        <div className="flex gap-3">
          <button onClick={()=>setStep('certify')} className="flex-1 border border-slate-700 text-slate-400 hover:text-slate-200 hover:border-slate-500 font-semibold py-3 rounded-xl text-sm transition cursor-pointer">
            Sem carimbo visual
          </button>
          <button onClick={()=>setStep('certify')} disabled={!sigPos}
            className="flex-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold py-3 rounded-xl text-sm transition cursor-pointer active:scale-[0.98]">
            {sigPos ? 'Usar esta posição →' : 'Clique no documento primeiro'}
          </button>
        </div>
      </div>
    );
  }

  // ── STEP: CERTIFY ────────────────────────────────────────────────────────
  if (step === 'certify') return (
    <div className="space-y-5">
      <div className="bg-[#0d1422] rounded-3xl border border-slate-800/60 p-6 space-y-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white">Certificado Digital A1</h3>
          <button onClick={()=>setStep('position')} className="text-slate-400 hover:text-white text-xs border border-slate-700 hover:border-slate-500 px-3 py-1.5 rounded-lg transition cursor-pointer">← Voltar</button>
        </div>
        {sigPos && (
          <div className="flex items-center gap-2 bg-indigo-950/30 border border-indigo-800/30 rounded-xl px-4 py-2.5 text-[11px] text-indigo-300">
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-indigo-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 13l4 4L19 7"/></svg>
            Carimbo posicionado na página {sigPos.page} ({Math.round(sigPos.x)}, {Math.round(sigPos.y)} pt)
          </div>
        )}
        <UpZone accept=".pfx,.p12" file={pfxFile} drag={pfxDrag} onDO={()=>setPfxDrag(true)} onDL={()=>setPfxDrag(false)}
          onDrop={f=>{setPfxFile(f);setPfxDrag(false);setError(null);}} onChange={f=>{setPfxFile(f);setError(null);}}
          path="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
          label="Clique ou arraste o certificado .pfx" hint="Arquivo .pfx ou .p12 ICP-Brasil" color="indigo"/>
        <div className="relative">
          <input type={showPwd?'text':'password'} value={password} onChange={e=>{setPassword(e.target.value);setError(null);}}
            onKeyDown={e=>e.key==='Enter'&&handleSign()} placeholder="Senha do arquivo .pfx"
            className="w-full bg-slate-900 border border-slate-700 focus:border-indigo-500 rounded-xl px-4 py-3 text-sm text-slate-200 placeholder-slate-600 outline-none transition pr-12"/>
          <button type="button" onClick={()=>setShowPwd(v=>!v)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer p-1">
            {showPwd
              ? <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
              : <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>}
          </button>
        </div>
        {/* Optional history metadata */}
        <div className="bg-slate-900/40 border border-slate-700/40 rounded-2xl p-4 space-y-2.5">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-violet-400" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
            Informações para o histórico (opcional)
          </p>
          <input type="text" placeholder="Nome do paciente" value={histPatient} onChange={e => setHistPatient(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 focus:border-violet-500 rounded-xl px-3 py-2 text-xs text-slate-200 placeholder-slate-600 outline-none transition"/>
          <input type="text" placeholder="Observação / descrição" value={histNote} onChange={e => setHistNote(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 focus:border-violet-500 rounded-xl px-3 py-2 text-xs text-slate-200 placeholder-slate-600 outline-none transition"/>
        </div>
        <div className="flex items-start gap-3 bg-amber-950/25 border border-amber-800/25 rounded-xl p-3.5 text-[11px] text-amber-300/80">
          <svg viewBox="0 0 24 24" className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg>
          <span><strong className="text-amber-300">Segurança:</strong> O .pfx é processado apenas no servidor local e descartado após a assinatura.</span>
        </div>
        {error && <div className="flex items-start gap-2 bg-rose-950/25 border border-rose-700/30 text-rose-300 text-xs p-3.5 rounded-xl"><svg viewBox="0 0 24 24" className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>{error}</div>}
        <button onClick={handleSign} disabled={loading||!pfxFile||!password}
          className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold py-3.5 rounded-xl text-sm transition cursor-pointer flex items-center justify-center gap-2.5 shadow-lg shadow-indigo-500/20 active:scale-[0.98]">
          {loading ? <><span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></span>Assinando...</> : <><Lock className="h-4 w-4"/>Gerar Assinatura Digital</>}
        </button>
      </div>
    </div>
  );

  // ── STEP: DONE ───────────────────────────────────────────────────────────
  const handleSaveToHistory = async () => {
    setSaveLoading(true);
    try {
      const res = await fetch('/api/salvar-doc-externo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: signedName,
          signedAt: signedDate || new Date().toISOString(),
          patientName: savePatient || null,
          note: saveNote || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setSavedData(data);
      setSavedToHist(true);
    } catch (err: any) {
      alert('Erro ao salvar: ' + err.message);
    } finally {
      setSaveLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-[#071510] rounded-3xl border border-emerald-900/40 p-7 space-y-5 shadow-xl">
        <div className="flex flex-col items-center text-center gap-4">
          <div className="h-20 w-20 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
            <svg viewBox="0 0 24 24" className="h-10 w-10 text-emerald-400" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>
          </div>
          <div>
            <h3 className="text-xl font-bold text-white">Documento assinado!</h3>
            <p className="text-sm text-slate-400 mt-1">Assinatura PKCS#7 ICP-Brasil aplicada com sucesso.</p>
            {signedDate && <p className="text-[11px] text-slate-500 mt-1">{new Date(signedDate).toLocaleString('pt-BR')}</p>}
          </div>
        </div>
        {sigPos && <div className="flex items-center gap-2 bg-indigo-950/20 border border-indigo-800/20 rounded-xl px-4 py-2.5 text-[11px] text-indigo-400 text-center justify-center"><svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 13l4 4L19 7"/></svg>Carimbo visual inserido na página {sigPos.page}</div>}
        <div className="bg-emerald-900/15 border border-emerald-700/25 rounded-xl p-4 flex items-center gap-3">
          <svg viewBox="0 0 24 24" className="h-8 w-8 text-emerald-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
          <div className="flex-1 min-w-0"><p className="text-sm font-bold text-emerald-300 truncate">{signedName}</p><p className="text-[11px] text-emerald-700">PDF com assinatura digital ICP-Brasil</p></div>
        </div>
        <button onClick={handleDownload} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3.5 rounded-xl text-sm transition cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-[0.98]">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4m4-5l5 5 5-5m-5 5V3"/></svg>Baixar PDF Assinado
        </button>

        {/* Auto-save confirmation + print button */}
        <div className="flex gap-3">
          <button onClick={() => {
            if (!signedB64) return;
            const bytes = atob(signedB64); const arr = new Uint8Array(bytes.length);
            for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
            const url = URL.createObjectURL(new Blob([arr], { type: 'application/pdf' }));
            const w = window.open(url, '_blank');
            if (w) { w.onload = () => w.print(); }
          }} className="flex-1 bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 rounded-xl text-xs transition cursor-pointer flex items-center justify-center gap-2 active:scale-[0.98]">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
            Imprimir
          </button>
          <div className="flex-1 flex items-center gap-2 bg-violet-950/30 border border-violet-800/30 rounded-xl px-3 py-2 text-[11px] text-violet-300">
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-violet-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 13l4 4L19 7"/></svg>
            {savedHistId ? 'Salvo no histórico' : 'Salvando...'}
          </div>
        </div>

        <div className="bg-slate-900/50 border border-slate-700/30 rounded-xl p-4 text-[11px] space-y-2">
          <p className="font-bold text-slate-300">Validar a assinatura:</p>
          <div className="space-y-1.5 text-slate-500">
            <p>• <strong className="text-slate-400">Adobe Reader:</strong> O painel de assinatura aparece automaticamente</p>
            <a href="https://validar.iti.gov.br" target="_blank" rel="noopener noreferrer" className="font-mono font-bold text-indigo-400 hover:text-indigo-300 hover:underline block">🔗 validar.iti.gov.br</a>
          </div>
        </div>
        <button onClick={reset} className="w-full border border-slate-700 text-slate-400 hover:text-slate-200 hover:border-slate-500 font-semibold py-2.5 rounded-xl text-sm transition cursor-pointer">Assinar outro documento</button>
      </div>
    </div>
  );
}


