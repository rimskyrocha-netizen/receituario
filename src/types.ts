/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DentalClinic {
  name: string;
  tagline: string;
  address: string;
  phone: string;
  whatsapp: string;
  logoUrl?: string;
}

export interface Dentist {
  id: string;
  name: string;
  cro: string;
  croState: string;
  cpf: string;
  email: string;
  specialties: string[];
  signatureStampUrl?: string; // or simulated base64
  username?: string;
  password?: string;
  role?: "admin" | "dentist";
}

export interface Patient {
  id: string;
  name: string;
  cpf: string;
  birthDate: string;
  phone: string;
  email: string;
  address: string;
}

export interface Formulation {
  name: string;
  dosage: string;
  quantity: string;
  instructions: string;
}

export interface DocumentModel {
  id: string;
  title: string;
  category: 'receita' | 'exame' | 'atestado' | 'encaminhamento';
  content: string; // pre-saved templates containing placeholders like {paciente}, {data}
}


export interface Prescription {
  id: string;
  dentistId: string;
  dentistName: string; // cached
  cro: string; // cached
  patientId: string;
  patientName: string; // cached
  patientCpf: string; // cached
  date: string;
  formulations: Formulation[];
  observations?: string;
  signatureToken: string; // digital signature representation hash
  signatureDate?: string;
  isValidated: boolean;
  signedAt?: string;          // ISO timestamp of A1 certificate signing
  signatureType?: 'cert-a1'; // type of digital signature used
  signedDocPath?: string;     // relative server path to signed PDF file
}

export interface ExamRequest {
  id: string;
  dentistId: string;
  dentistName: string;
  cro: string;
  patientId: string;
  patientName: string;
  patientCpf: string;
  date: string;
  examTypes: {
    radiographic: boolean;
    tomography: boolean;
    orthodontic: boolean;
  };
  specificExams: string[];
  indications: string;
  signatureToken: string;
  signatureDate?: string;
  signedAt?: string;
  signatureType?: 'cert-a1';
  signedDocPath?: string;
}

export interface MedicalCertificate {
  id: string;
  dentistId: string;
  dentistName: string;
  cro: string;
  patientId: string;
  patientName: string;
  patientCpf: string;
  date: string;
  daysOfAbsence: number;
  reason: string;
  showCid: boolean;
  cid?: string;
  fullText: string;
  signatureToken: string;
  signatureDate?: string;
  signedAt?: string;
  signatureType?: 'cert-a1';
  signedDocPath?: string;
}

export interface Referral {
  id: string;
  dentistId: string;
  dentistName: string;
  cro: string;
  patientId: string;
  patientName: string;
  patientCpf: string;
  date: string;
  destinationSpecialty: string;
  destinationProfessional: string;
  clinicalReason: string;
  signatureToken: string;
  signatureDate?: string;
  signedAt?: string;
  signatureType?: 'cert-a1';
  signedDocPath?: string;
}

export interface ActivityHistoryItem {
  id: string;
  type: 'receita' | 'exame' | 'atestado' | 'encaminhamento';
  date: string;
  dentistName: string;
  patientName: string;
  summary: string;
}
