import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAppState, useT } from '@/app/state';
import { addMemory, getMemory, MAX_BODY, MAX_TITLE, MemoryValidationError, updateMemory } from '@/core/memories/memories';
import { BackLink, Screen } from '@/ui/Layout';
import { IconImage } from '@/ui/icons';

export default function MemoryEditorScreen() {
  const { t } = useT();
  const { bumpData } = useAppState();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { id } = useParams();
  const editing = !!id;
  const withPhoto = editing || params.get('type') === 'photo';
  const prompt = editing ? '' : params.get('prompt') ?? '';
  const [loaded, setLoaded] = useState(!editing);
  const [missing, setMissing] = useState(false);
  /** Edit mode: true when the person removed the existing photo. */
  const [removePhoto, setRemovePhoto] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    void getMemory(id).then((m) => {
      if (!alive) return;
      if (!m) setMissing(true);
      else {
        setTitle(m.title);
        setBody(m.body);
        if (m.photo) setPreview(URL.createObjectURL(m.photo));
      }
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, [id]);

  const onFile = (f: File | undefined) => {
    if (!f) return;
    setPhoto(f);
    setRemovePhoto(false);
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(f);
    });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (id) {
        await updateMemory(id, { title, body, photo: photo ?? (removePhoto ? null : undefined) });
        bumpData();
        navigate(`/memories/${id}`, { replace: true });
      } else {
        await addMemory({ title, body, photo: photo ?? undefined });
        bumpData();
        navigate('/memories', { replace: true });
      }
    } catch (err) {
      setError(t(`memories.errors.${err instanceof MemoryValidationError ? err.code : 'generic'}`));
      setSaving(false);
    }
  };

  const onRemovePhoto = () => {
    setPhoto(null);
    setRemovePhoto(true);
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return null;
    });
    if (fileRef.current) fileRef.current.value = '';
  };

  if (editing && !loaded) return <Screen><div aria-busy="true" /></Screen>;
  if (missing) {
    return (
      <Screen>
        <header className="topbar"><BackLink to="/memories" /></header>
        <h1 className="title">{t('memories.notFound')}</h1>
      </Screen>
    );
  }

  return (
    <Screen>
      <header className="topbar"><BackLink to={id ? `/memories/${id}` : '/memories'} /></header>
      <h1 className="display">{editing ? t('memories.editTitle') : t('memories.newTitle')}</h1>
      {prompt && <p className="prompt-text muted">{prompt}</p>}
      <form onSubmit={submit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
        {withPhoto && (
          <div className="field">
            <span style={{ fontWeight: 700 }}>{t('memories.photoLabel')}</span>
            {preview && <img src={preview} alt={t('memories.photoPreview')} className="photo-preview" />}
            <input ref={fileRef} type="file" accept="image/*" className="visually-hidden" id="photo" onChange={(e) => onFile(e.target.files?.[0])} />
            <button type="button" className="btn btn--secondary" onClick={() => fileRef.current?.click()}>
              <IconImage />{preview ? t('memories.changePhoto') : editing ? t('memories.addPhoto') : t('memories.choosePhoto')}
            </button>
            {editing && preview && (
              <button type="button" className="btn btn--quiet" onClick={onRemovePhoto}>{t('memories.removePhoto')}</button>
            )}
          </div>
        )}
        <div className="field">
          <label htmlFor="title">{t('memories.titleLabel')}</label>
          <input id="title" className="input" value={title} maxLength={MAX_TITLE} onChange={(e) => setTitle(e.target.value)} placeholder={t('memories.titleHint')} autoComplete="off" required aria-invalid={!!error && !title.trim()} />
        </div>
        <div className="field">
          <label htmlFor="body">{t('memories.bodyLabel')}</label>
          <textarea id="body" className="textarea" value={body} maxLength={MAX_BODY} onChange={(e) => setBody(e.target.value)} placeholder={t('memories.bodyHint')} />
        </div>
        {error && <p className="notice" role="alert">{error}</p>}
        <button type="submit" className="btn btn--primary" disabled={saving}>
          {saving ? t('memories.saving') : editing ? t('memories.saveChanges') : t('memories.save')}
        </button>
      </form>
    </Screen>
  );
}
