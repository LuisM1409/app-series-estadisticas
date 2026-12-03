import { Cloud, PenSquare } from 'lucide-react';
import { SERVER_WAKE_MESSAGE } from '../../services/api.ts';

interface ServerWakeNoticeProps {
  context: 'parse' | 'classify';
  onUseManual?: () => void;
}

export function ServerWakeNotice({ context, onUseManual }: ServerWakeNoticeProps) {
  return (
    <div
      role='status'
      aria-live='polite'
      className='hard-edge-card rounded-2xl p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'
      style={{ borderColor: 'var(--border-strong)' }}
    >
      <div className='flex items-start gap-3 min-w-0'>
        <div
          className='mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-subtle'
          style={{ backgroundColor: 'var(--accent-soft)' }}
        >
          <Cloud className='h-4 w-4 text-accent' strokeWidth={1.5} />
        </div>
        <div className='space-y-1 min-w-0'>
          <p className='text-sm font-semibold text-primary'>{SERVER_WAKE_MESSAGE}</p>
          <p className='text-xs text-muted leading-relaxed'>
            {context === 'parse'
              ? 'Render puede tardar hasta un minuto en el primer acceso. La petición tiene un límite de 60 segundos y podrás reintentarla.'
              : 'Los cálculos locales ya están listos; la interpretación IA se actualizará cuando responda el servidor.'}
          </p>
        </div>
      </div>

      <div className='flex shrink-0 items-center gap-2 self-start sm:self-auto'>
        <span className='skeleton-shimmer h-1.5 w-20 rounded-full' aria-hidden='true' />
        {onUseManual && (
          <button
            type='button'
            onClick={onUseManual}
            className='interactive-control inline-flex items-center gap-1.5 rounded-xl border border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-primary hover:border-accent'
          >
            <PenSquare className='h-3.5 w-3.5 text-accent' strokeWidth={1.5} />
            Usar entrada manual
          </button>
        )}
      </div>
    </div>
  );
}
