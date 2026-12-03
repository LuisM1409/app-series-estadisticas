import {
  AlertTriangle,
  CloudOff,
  HelpCircle,
  PenSquare,
  RefreshCw,
  X,
} from 'lucide-react';
import { ApiRequestError } from '../../services/api.ts';

interface ErrorAlertProps {
  error: ApiRequestError | Error;
  onDismiss: () => void;
  onRetry?: () => void;
  onManualEntry?: () => void;
}

export function ErrorAlert({ error, onDismiss, onRetry, onManualEntry }: ErrorAlertProps) {
  const apiErr = error instanceof ApiRequestError ? error : null;
  const isAmbiguousOrIncomplete =
    apiErr?.code === 'INSUFFICIENT_DATA' || apiErr?.code === 'AMBIGUOUS_INPUT';
  const isNoKey = apiErr?.code === 'AI_NOT_CONFIGURED';
  const isUpstreamIssue = apiErr?.code === 'AI_UPSTREAM_ERROR';
  const isServerAvailabilityIssue =
    apiErr?.code === 'SERVER_TIMEOUT' || apiErr?.code === 'NETWORK_ERROR';

  const title = apiErr?.code === 'AMBIGUOUS_INPUT'
    ? 'Enunciado ambiguo detectado por la IA'
    : apiErr?.code === 'INSUFFICIENT_DATA'
      ? 'Faltan datos en el enunciado'
      : isNoKey
        ? 'Falta configurar la clave de IA en el servidor'
        : apiErr?.code === 'SERVER_TIMEOUT'
          ? 'El servidor en la nube no respondió a tiempo'
          : apiErr?.code === 'NETWORK_ERROR'
            ? 'Sin conexión con el servidor en la nube'
            : isUpstreamIssue
              ? 'El proveedor de IA rechazó la solicitud'
            : 'No se pudo completar la operación';

  return (
    <div
      role='alert'
      className='rounded-2xl border p-4 sm:p-5 space-y-3'
      style={{
        backgroundColor: isAmbiguousOrIncomplete ? 'var(--status-mod-bg)' : 'var(--status-danger-bg)',
        borderColor: isAmbiguousOrIncomplete ? 'var(--status-mod-fg)' : 'var(--status-danger-fg)',
      }}
    >
      <div className='flex items-start justify-between gap-3'>
        <div className='flex items-start gap-3'>
          {isAmbiguousOrIncomplete ? (
            <HelpCircle
              className='h-5 w-5 shrink-0 mt-0.5'
              style={{ color: 'var(--status-mod-fg)' }}
              strokeWidth={1.5}
            />
          ) : isServerAvailabilityIssue ? (
            <CloudOff
              className='h-5 w-5 shrink-0 mt-0.5'
              style={{ color: 'var(--status-danger-fg)' }}
              strokeWidth={1.5}
            />
          ) : (
            <AlertTriangle
              className='h-5 w-5 shrink-0 mt-0.5'
              style={{ color: 'var(--status-danger-fg)' }}
              strokeWidth={1.5}
            />
          )}
          <div className='space-y-1'>
            <p className='text-sm font-semibold text-primary'>{title}</p>
            <p className='text-xs sm:text-sm leading-relaxed text-primary/90'>{error.message}</p>
            {(isServerAvailabilityIssue || isUpstreamIssue) && (
              <p className='text-xs leading-relaxed text-primary/80'>
                La entrada manual sigue disponible y no necesita conexión.
              </p>
            )}
          </div>
        </div>
        <button
          type='button'
          onClick={onDismiss}
          aria-label='Cerrar aviso'
          className='interactive-control rounded-lg p-1 text-muted hover:text-primary'
        >
          <X className='h-4 w-4' strokeWidth={1.5} />
        </button>
      </div>

      {apiErr && apiErr.clarifyingQuestions.length > 0 && (
        <div className='rounded-xl border border-subtle bg-elevated/90 p-3 space-y-1.5'>
          <p className='font-mono text-[11px] uppercase tracking-wider text-muted'>
            Para resolverlo puedes aclarar:
          </p>
          <ul className='list-disc pl-4 space-y-1 text-xs text-primary'>
            {apiErr.clarifyingQuestions.map((question, index) => (
              <li key={index}>{question}</li>
            ))}
          </ul>
        </div>
      )}

      {apiErr && apiErr.details.length > 0 && (
        <ul className='font-mono text-[11px] text-muted space-y-0.5 pl-8'>
          {apiErr.details.map((detail, index) => (
            <li key={index}>{detail}</li>
          ))}
        </ul>
      )}

      {(onRetry || onManualEntry) && (
        <div className='flex flex-wrap items-center gap-2 pt-1 pl-8'>
          {onRetry && (
            <button
              type='button'
              onClick={onRetry}
              className='interactive-control inline-flex items-center gap-1.5 rounded-xl border border-strong bg-elevated px-3 py-1.5 text-xs font-semibold text-primary hover:border-accent'
            >
              <RefreshCw className='h-3.5 w-3.5 text-accent' strokeWidth={1.5} />
              Reintentar
            </button>
          )}
          {onManualEntry && (
            <button
              type='button'
              onClick={onManualEntry}
              className='interactive-control inline-flex items-center gap-1.5 rounded-xl border border-strong bg-elevated px-3 py-1.5 text-xs font-medium text-primary hover:border-accent'
            >
              <PenSquare className='h-3.5 w-3.5 text-accent' strokeWidth={1.5} />
              Editar o ingresar datos manualmente
            </button>
          )}
        </div>
      )}
    </div>
  );
}
