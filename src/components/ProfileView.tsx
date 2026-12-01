import React, { useState, useEffect, useRef } from 'react';
import {
  UserRound,
  Camera,
  Star,
  Briefcase,
  FileCheck,
  Upload,
  CheckCircle2,
  Check,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { databaseService } from '../services/databaseService';
import { ApplicatorProfile, AreaOfExpertise, User as UserType } from '../types';
import { EXPERTISE_OPTIONS, EXPERTISE_ICONS } from '../constants/profile';
import { AddressFields } from './AddressFields';
import { PhoneInput, phoneValueFromStored } from './PhoneInput';
import { buildAddressSummary } from '../types/address';
import IntegerInput from './IntegerInput';
import { profileToAddress, mergeAddressIntoProfile } from '../utils/profileAddress';
import type { PhoneInputValue } from './PhoneInput';
import { compressImageFile } from '../lib/compressImage';
import { cn } from '../lib/utils';
import { Badge, Button, Card, CardBody, CardHeader, Field, Input, PageHeader, SectionLabel, inputClass } from './ui';

interface ProfileViewProps {
  user: UserType;
}

export default function ProfileView({ user }: ProfileViewProps) {
  const [profile, setProfile] = useState<ApplicatorProfile>({
    id: user.id,
    fullName: user.businessName || '',
    experienceYears: 1,
    rating: 5,
    phone: '',
    address: '',
    areasOfExpertise: [],
    verifiedDocuments: false,
    documentsUrls: [],
    photoUrl: ''
  });

  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [address, setAddress] = useState(() => emptyApplicatorAddressFromProfile());
  const [phone, setPhone] = useState<PhoneInputValue>(() => phoneValueFromStored(''));
  const fileInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  function emptyApplicatorAddressFromProfile() {
    return profileToAddress({
      id: user.id,
      fullName: '',
      experienceYears: 1,
      rating: 5,
      phone: '',
      address: '',
      areasOfExpertise: [],
      verifiedDocuments: false,
      documentsUrls: [],
    });
  }

  useEffect(() => {
    databaseService.getProfile(user.id).then((saved) => {
      if (!saved) return;
      setProfile(saved);
      setAddress(profileToAddress(saved));
      setPhone(
        phoneValueFromStored(saved.phone, saved.phoneCountryCode || '+55'),
      );
    });
  }, [user.id]);

  const handleSave = async () => {
    const payload = mergeAddressIntoProfile(
      {
        ...profile,
        phone: phone.stored,
        phoneCountryCode: phone.countryCode,
        phoneNational: phone.national,
        address: buildAddressSummary(address),
      },
      address,
    );
    setIsSaving(true);
    try {
      await databaseService.setProfile(user.id, payload);
      setProfile(payload);
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);
    } finally {
      setIsSaving(false);
    }
  };

  const toggleExpertise = (area: AreaOfExpertise) => {
    setProfile(prev => ({
      ...prev,
      areasOfExpertise: prev.areasOfExpertise.includes(area)
        ? prev.areasOfExpertise.filter(a => a !== area)
        : [...prev.areasOfExpertise, area]
    }));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setProfile((prev) => ({ ...prev, photoUrl: compressed }));
    } catch {
      alert('Não foi possível usar esta imagem. Tente um arquivo menor (JPG ou PNG).');
    }
    e.target.value = '';
  };

  const handleDocUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      // In a real app, we'd upload to a server/cloud storage
      // For this demo, we'll just simulate by adding their names to the list
      const newDocs = Array.from(files as FileList).map(f => f.name);
      // O selo "Verificado" vem só do servidor (verifiedDocuments); escolher arquivos não verifica nada.
      setProfile(prev => ({
        ...prev,
        documentsUrls: [...prev.documentsUrls, ...newDocs],
      }));
    }
  };

  const saveButton = (extra?: string) => (
    <Button variant="primary" icon={<Save />} loading={isSaving} onClick={handleSave} className={extra}>
      {isSaving ? 'Salvando…' : 'Salvar alterações'}
    </Button>
  );

  return (
    <div className="w-full space-y-6">
      <PageHeader
        title="Meu perfil"
        description="A logo aparece nos PDFs dos orçamentos que você envia aos clientes."
        actions={saveButton()}
      />

      {/* Resumo do perfil */}
      <Card>
        <CardBody className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="flex items-center gap-4 sm:block shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Trocar logo"
                className="group relative size-24 rounded-xl bg-slate-800/80 ring-1 ring-slate-700/80 overflow-hidden grid place-items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
              >
                {profile.photoUrl ? (
                  <img src={profile.photoUrl} alt="Logo do perfil" className="size-full object-cover" />
                ) : (
                  <UserRound size={36} className="text-slate-500" />
                )}
                <span className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity grid place-items-center">
                  <Camera className="text-white" size={20} />
                </span>
              </button>
              {profile.verifiedDocuments && (
                <span
                  className="absolute -bottom-1.5 -right-1.5 grid place-items-center size-6 rounded-full bg-emerald-500 text-white ring-2 ring-slate-900"
                  title="Documentos verificados"
                >
                  <CheckCircle2 size={14} />
                </span>
              )}
            </div>
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept="image/*"
              onChange={handlePhotoUpload}
            />
            <Button
              variant="secondary"
              size="sm"
              icon={<Camera />}
              onClick={() => fileInputRef.current?.click()}
              className="sm:hidden h-10"
            >
              {profile.photoUrl ? 'Trocar logo' : 'Enviar logo'}
            </Button>
          </div>

          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <h2 className="text-xl font-semibold text-white tracking-tight break-words">
                {profile.fullName || 'Seu nome profissional'}
              </h2>
              <span className="inline-flex items-center gap-0.5" aria-label={`Avaliação ${profile.rating} de 5`}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    size={14}
                    className={star <= profile.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-600'}
                  />
                ))}
              </span>
              {profile.verifiedDocuments && (
                <Badge tone="success" icon={<ShieldCheck />}>
                  Verificado
                </Badge>
              )}
            </div>

            <p className="flex items-center gap-2 text-sm text-slate-400">
              <Briefcase size={14} className="text-slate-500" />
              {profile.experienceYears} {profile.experienceYears === 1 ? 'ano' : 'anos'} de experiência
            </p>

            {profile.verifiedDocuments && profile.areasOfExpertise.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {profile.areasOfExpertise.map((area) => (
                  <Badge key={area} icon={EXPERTISE_ICONS[area]}>
                    {area}
                  </Badge>
                ))}
              </div>
            )}

            <p className="hidden sm:block text-xs text-slate-500">
              Logo em JPG ou PNG.
            </p>
          </div>
        </CardBody>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Dados cadastrais */}
        <Card>
          <CardHeader
            icon={<UserRound />}
            title="Dados cadastrais"
            description="Telefone e endereço ficam visíveis apenas para a administração da rede."
          />
          <CardBody className="space-y-5">
            <Field label="Nome profissional" htmlFor="profile-full-name">
              <Input
                id="profile-full-name"
                type="text"
                value={profile.fullName}
                onChange={(e) => setProfile((prev) => ({ ...prev, fullName: e.target.value }))}
                placeholder="Ex.: João da Silva Envelopamentos"
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-[1fr_9rem] gap-5">
              <Field label="Telefone">
                <PhoneInput value={phone} onChange={setPhone} />
              </Field>
              <Field label="Anos de profissão">
                <IntegerInput
                  value={profile.experienceYears}
                  onChange={(experienceYears) => setProfile((prev) => ({ ...prev, experienceYears }))}
                  className={inputClass}
                  placeholder="0"
                />
              </Field>
            </div>

            <div className="pt-1">
              <SectionLabel>Endereço</SectionLabel>
              <AddressFields value={address} onChange={setAddress} />
            </div>
          </CardBody>
        </Card>

        {/* Especialidades */}
        <Card>
          <CardHeader
            icon={<ShieldCheck />}
            title="Áreas de especialidade"
            description="Aparecem no seu perfil depois da verificação."
          />
          <CardBody>
            <div className="grid grid-cols-1 gap-2">
              {EXPERTISE_OPTIONS.map((area) => {
                const selected = profile.areasOfExpertise.includes(area);
                return (
                  <button
                    key={area}
                    type="button"
                    onClick={() => toggleExpertise(area)}
                    aria-pressed={selected}
                    className={cn(
                      'flex items-center gap-3 h-12 px-4 rounded-lg border text-left text-sm font-medium transition-colors',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
                      selected
                        ? 'border-brand-500/50 bg-brand-500/10 text-white'
                        : 'border-slate-700/80 bg-slate-950/60 text-slate-300 hover:border-slate-600 hover:text-white',
                    )}
                  >
                    <span
                      className={cn(
                        'grid place-items-center size-5 shrink-0 rounded border transition-colors',
                        selected ? 'border-brand-500 bg-brand-500 text-white' : 'border-slate-600',
                      )}
                    >
                      {selected && <Check size={13} strokeWidth={3} />}
                    </span>
                    <span className="text-slate-500 [&_svg]:size-4" aria-hidden>
                      {EXPERTISE_ICONS[area]}
                    </span>
                    <span className="flex-1">{area}</span>
                  </button>
                );
              })}
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Documentos */}
      <Card>
        <CardHeader
          icon={<FileCheck />}
          title="Documentos comprobatórios"
          description="Certificados e comprovantes de experiência para a verificação do seu perfil."
          actions={
            profile.verifiedDocuments ? (
              <Badge tone="success" dot>
                Verificado
              </Badge>
            ) : undefined
          }
        />
        <CardBody className="space-y-4">
          <button
            type="button"
            onClick={() => docInputRef.current?.click()}
            className="group w-full rounded-xl border border-dashed border-slate-700 bg-slate-950/30 px-6 py-8 flex flex-col items-center justify-center gap-3 text-center transition-colors hover:border-brand-500/50 hover:bg-slate-900/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
          >
            <span className="grid place-items-center size-10 rounded-lg bg-slate-800/80 text-slate-300 group-hover:text-brand-300 transition-colors">
              <Upload size={18} />
            </span>
            <span>
              <span className="block text-sm font-medium text-white">Enviar documentos</span>
              <span className="block text-xs text-slate-500 mt-1">PDF, JPG ou PNG, até 10 MB cada</span>
            </span>
          </button>
          <input type="file" ref={docInputRef} className="hidden" multiple onChange={handleDocUpload} />

          {profile.documentsUrls.length > 0 && (
            <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
              {profile.documentsUrls.map((doc, idx) => (
                <li
                  key={idx}
                  className="flex items-center gap-3 h-11 px-3 rounded-lg border border-slate-800 bg-slate-950/40 text-sm text-slate-300"
                >
                  <FileCheck size={16} className="shrink-0 text-slate-500" />
                  <span className="truncate flex-1">{doc}</span>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <div className="flex justify-end">{saveButton('max-sm:w-full')}</div>

      {/* Aviso de sucesso */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={showSuccess ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
        className={cn(
          'fixed z-[100] left-4 right-4 bottom-24 sm:left-auto sm:right-6 sm:bottom-6 sm:w-auto',
          !showSuccess && 'pointer-events-none',
        )}
        aria-live="polite"
      >
        <div className="flex items-center gap-3 rounded-lg border border-emerald-500/30 bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-(--shadow-pop)">
          <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
          Perfil atualizado com sucesso.
        </div>
      </motion.div>
    </div>
  );
}
