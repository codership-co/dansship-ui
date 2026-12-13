import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';

import { cn, documentCut, formatPrice, partialFixedCoverage } from '@helpers';

import type { PaymentDocument, PaymentMonthCut, PaymentMonthSummary } from '@core/api';

type PaymentMonthsListProps = {
  months: Array<PaymentMonthSummary>;
  isGenerating: boolean;
  isConfirming: boolean;
  isOpeningDocument: boolean;
  onGenerate: (month: PaymentMonthSummary) => void;
  onConfirm: (documentId: string) => void;
  onDispute: (documentId: string) => void;
  onDownload: (documentId: string) => void;
};

function monthKey(month: PaymentMonthSummary) {
  return `${month.year}-${month.month}`;
}

function isCurrentColombiaMonth(year: number, month: number) {
  const [currentYear, currentMonth] = new Date()
    .toLocaleDateString('en-CA', { timeZone: 'America/Bogota' })
    .split('-')
    .map(Number);

  return year === currentYear && month === currentMonth;
}

function monthDocuments(month: PaymentMonthSummary) {
  if (month.documents?.length) return month.documents;

  return month.issued_document ? [month.issued_document] : [];
}

function monthTotal(documents: Array<PaymentDocument>) {
  const counted = documents.filter(document => document.status !== 'voided');

  if (!counted.length) return null;

  return counted.reduce((sum, document) => sum + document.total_amount, 0);
}

function documentNote(document: PaymentDocument, voidedNote: (reason: string) => string) {
  if (document.status === 'voided' && document.void_reason) return voidedNote(document.void_reason);

  return document.dispute_reason || null;
}

function DocumentActions({
  document,
  alignEnd,
  isConfirming,
  isOpeningDocument,
  onConfirm,
  onDispute,
  onDownload,
}: {
  document: PaymentDocument;
  alignEnd?: boolean;
  isConfirming: boolean;
  isOpeningDocument: boolean;
  onConfirm: (documentId: string) => void;
  onDispute: (documentId: string) => void;
  onDownload: (documentId: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', alignEnd && 'justify-end')}>
      {document.status === 'issued' ? (
        <>
          <Button
            color='primary'
            variant='solid'
            size='small'
            type='button'
            disabled={isConfirming}
            onClick={() => onConfirm(document.id)}
          >
            {t('profile:paymentDocuments.confirm')}
          </Button>
          <Button color='primary' variant='outlined' size='small' type='button' onClick={() => onDispute(document.id)}>
            {t('profile:paymentDocuments.dispute')}
          </Button>
        </>
      ) : null}
      <Button
        color='primary'
        variant='outlined'
        size='small'
        type='button'
        disabled={isOpeningDocument}
        onClick={() => onDownload(document.id)}
      >
        {t('profile:paymentDocuments.download')}
      </Button>
    </div>
  );
}

interface CutRow {
  number: number;
  line: string;
  note: string | null;
  canGenerate: boolean;
}

/** One row per cut without a live cuenta: its status, and what is missing to generate it. */
function useCutRows(month: PaymentMonthSummary, missing: string | null): Array<CutRow> {
  const { t } = useTranslation();
  const monthName = (value: number) => t(`profile:paymentDocuments.months.${value}`).toLocaleLowerCase('es-CO');
  const days = (cut: PaymentMonthCut) =>
    t('profile:paymentDocuments.cuts.days', {
      startDay: Number(cut.start_date.slice(8, 10)),
      endDay: Number(cut.end_date.slice(8, 10)),
      month: monthName(Number(cut.start_date.slice(5, 7))),
    });

  const describe = (cut: PaymentMonthCut): Pick<CutRow, 'note' | 'canGenerate'> & { status: string } => {
    const status = t(`profile:paymentDocuments.cuts.status.${cut.state}`, {
      date: `${Number(cut.available_from.slice(8, 10))} de ${monthName(Number(cut.available_from.slice(5, 7)))}`,
    });

    if (cut.state === 'nothing_to_bill') {
      return { status, note: t('profile:paymentDocuments.cuts.nothingNote'), canGenerate: false };
    }

    if (cut.state === 'waiting') {
      const holder = month.cuts.find(other => other.number === cut.waiting_cut);

      return {
        status,
        note:
          holder && cut.waiting_for
            ? t(`profile:paymentDocuments.cuts.waitingFor.${cut.waiting_for}`, { days: days(holder) })
            : null,
        canGenerate: false,
      };
    }

    if (cut.state === 'available' && missing) {
      return {
        status: t('profile:paymentDocuments.monthStatus.blocked'),
        note: t('profile:paymentDocuments.cuts.missingNote', { missing }),
        canGenerate: false,
      };
    }

    if (cut.state === 'available') {
      return {
        status,
        note: t('profile:paymentDocuments.cuts.availableNote', { days: days(cut) }),
        canGenerate: month.can_generate,
      };
    }

    return { status, note: null, canGenerate: false };
  };

  return month.cuts
    .filter(cut => cut.state !== 'issued')
    .map(cut => {
      const { status, note, canGenerate } = describe(cut);
      const line = t('profile:paymentDocuments.cuts.line', { days: days(cut), status });

      return { number: cut.number, line: line.charAt(0).toLocaleUpperCase('es-CO') + line.slice(1), note, canGenerate };
    });
}

function GenerateButton({ isGenerating, onClick }: { isGenerating: boolean; onClick: () => void }) {
  const { t } = useTranslation();

  return (
    <Button color='primary' variant='solid' size='small' type='button' disabled={isGenerating} onClick={onClick}>
      {t('profile:paymentDocuments.generate')}
    </Button>
  );
}

function MonthBlock({
  month,
  isGenerating,
  isConfirming,
  isOpeningDocument,
  onGenerate,
  onConfirm,
  onDispute,
  onDownload,
}: { month: PaymentMonthSummary } & Omit<PaymentMonthsListProps, 'months'>) {
  const { t } = useTranslation();
  const documents = monthDocuments(month);
  const total = monthTotal(documents);
  const hasCuts = month.cuts.length > 0;
  // With cuts, each cut has its own row and button.
  const canGenerate = !hasCuts && (month.can_generate || month.status === 'available');
  const generateNote =
    month.can_generate && isCurrentColombiaMonth(month.year, month.month)
      ? t('profile:paymentDocuments.substituteOpenMonth')
      : t('profile:paymentDocuments.closedMonthGenerate');
  const missing = month.missing_requirements.length
    ? month.missing_requirements
        .map(code =>
          t(`profile:paymentDocuments.missing.${code}`, {
            defaultValue: code,
          }),
        )
        .join(', ')
    : null;
  const missingNote = month.status === 'blocked' ? missing : null;
  const cutRows = useCutRows(month, missing);
  const emptyStatus =
    !hasCuts &&
    documents.length === 0 &&
    (month.status === 'in_progress' || month.status === 'blocked' || month.status === 'nothing_pending')
      ? t(`profile:paymentDocuments.monthStatus.${month.status}`)
      : null;

  const periodLabel = `${t(`profile:paymentDocuments.months.${month.month}`)} ${month.year}`;
  const totalLabel = total === null ? '—' : formatPrice(total, 'COP');
  const accountLine = (document: PaymentDocument, index: number) =>
    t('profile:paymentDocuments.accountLine', {
      index: index + 1,
      status: t(`profile:paymentDocuments.monthStatus.${document.status}`, {
        defaultValue: document.status,
      }),
      amount: formatPrice(document.total_amount, 'COP'),
    });
  const coverageLine = (document: PaymentDocument) => {
    const coverage = partialFixedCoverage(document);
    const cut = documentCut(document);

    // A mixed cuenta covers the cut, not only the days of its fixed part.
    if (cut && (!coverage || document.payment_type === 'mixed')) {
      return t('profile:paymentDocuments.cutLine', {
        startDay: cut.startDay,
        endDay: cut.endDay,
        month: t(`profile:paymentDocuments.months.${cut.month}`).toLocaleLowerCase('es-CO'),
        year: cut.year,
      });
    }

    if (!coverage) return null;

    return t('profile:paymentDocuments.prorationLine', {
      startDay: coverage.startDay,
      endDay: coverage.endDay,
      month: t(`profile:paymentDocuments.months.${coverage.month}`).toLocaleLowerCase('es-CO'),
      year: coverage.year,
      daysCovered: coverage.daysCovered,
      daysInMonth: coverage.daysInMonth,
    });
  };
  const mixedLabel = (document: PaymentDocument) => {
    if (document.payment_type === 'mixed') return t('profile:paymentDocuments.paymentTypes.mixed');

    if (document.payment_type === 'extras_only') return t('profile:paymentDocuments.paymentTypes.extras_only');

    return null;
  };

  return (
    <div className='border-b border-border last:border-b-0 md:border-b-2'>
      <div className='px-4 py-4 md:hidden'>
        <p className='font-semibold'>{periodLabel}</p>

        <div className='mt-4'>
          <p className='text-[10px] font-semibold tracking-wide text-muted-foreground uppercase'>
            {t('profile:paymentDocuments.columns.total')}
          </p>
          <p className='mt-0.5 text-[13px] font-semibold'>{totalLabel}</p>
        </div>

        <div className='mt-4'>
          {documents.length > 0 || emptyStatus || cutRows.length > 0 ? (
            <p className='mb-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase'>
              {t('profile:paymentDocuments.columns.documents')}
            </p>
          ) : null}
          {emptyStatus ? (
            <div className='flex flex-col gap-1 py-1'>
              <span className='text-[13px] font-semibold'>{emptyStatus}</span>
              {missingNote ? <p className='text-xs text-muted-foreground'>{missingNote}</p> : null}
            </div>
          ) : null}
          {documents.map((document, index) => {
            const note = documentNote(document, reason => t('profile:paymentDocuments.voidedNote', { reason }));

            return (
              <div key={document.id} className={cn('py-2', index > 0 && 'mt-1 border-t border-border pt-3')}>
                <p className='text-[13px] font-semibold break-words'>{accountLine(document, index)}</p>
                {mixedLabel(document) ? (
                  <p className='mt-0.5 text-xs text-muted-foreground'>{mixedLabel(document)}</p>
                ) : null}
                {coverageLine(document) ? (
                  <p className='mt-0.5 text-xs text-muted-foreground'>{coverageLine(document)}</p>
                ) : null}
                <div className='mt-0.5 grid gap-0.5'>
                  {note ? <p className='m-0 text-xs leading-snug text-muted-foreground'>{note}</p> : null}
                </div>
                <div className='mt-2'>
                  <DocumentActions
                    document={document}
                    isConfirming={isConfirming}
                    isOpeningDocument={isOpeningDocument}
                    onConfirm={onConfirm}
                    onDispute={onDispute}
                    onDownload={onDownload}
                  />
                </div>
              </div>
            );
          })}
          {cutRows.map((row, index) => (
            <div
              key={row.number}
              className={cn('py-2', (index > 0 || documents.length > 0) && 'mt-1 border-t border-border pt-3')}
            >
              <p className='text-[13px] font-semibold break-words'>{row.line}</p>
              {row.note ? <p className='mt-0.5 text-xs text-muted-foreground'>{row.note}</p> : null}
              {row.canGenerate ? (
                <div className='mt-2'>
                  <GenerateButton isGenerating={isGenerating} onClick={() => onGenerate(month)} />
                </div>
              ) : null}
            </div>
          ))}
          {canGenerate ? (
            <div className={cn(documents.length > 0 && 'mt-2 border-t border-dashed border-border pt-3')}>
              <p className='text-[10px] font-semibold tracking-wide text-primary uppercase'>
                {t('profile:paymentDocuments.newAccount')}
              </p>
              <p className='mt-1.5 text-xs text-muted-foreground'>{generateNote}</p>
              <div className='mt-3'>
                <GenerateButton isGenerating={isGenerating} onClick={() => onGenerate(month)} />
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className='hidden md:grid md:grid-cols-[140px_110px_minmax(0,1fr)_230px]'>
        <div className='px-4 py-4 font-semibold'>{periodLabel}</div>
        <div className='px-4 py-4 text-[13px] font-semibold'>{totalLabel}</div>
        <div className='min-w-0 py-4 md:col-span-2'>
          {emptyStatus ? (
            <div className='grid grid-cols-[minmax(0,1fr)_230px]'>
              <div className='flex flex-col gap-1 px-4 py-1'>
                <span className='text-[13px] font-semibold'>{emptyStatus}</span>
                {missingNote ? <p className='text-xs text-muted-foreground'>{missingNote}</p> : null}
              </div>
            </div>
          ) : null}
          {documents.map((document, index) => {
            const note = documentNote(document, reason => t('profile:paymentDocuments.voidedNote', { reason }));

            return (
              <div
                key={document.id}
                className={cn(
                  'grid min-h-[38px] grid-cols-[minmax(0,1fr)_230px] items-center',
                  index < documents.length - 1 && 'border-b border-border',
                )}
              >
                <div className='flex min-w-0 flex-col justify-center gap-0.5 px-4 py-2'>
                  <span className='text-[13px] font-semibold break-words'>{accountLine(document, index)}</span>
                  {mixedLabel(document) ? (
                    <p className='text-xs text-muted-foreground'>{mixedLabel(document)}</p>
                  ) : null}
                  {coverageLine(document) ? (
                    <p className='text-xs text-muted-foreground'>{coverageLine(document)}</p>
                  ) : null}
                  <div className='grid gap-0.5'>
                    {note ? <p className='m-0 text-xs leading-snug text-muted-foreground'>{note}</p> : null}
                  </div>
                </div>
                <div className='flex min-w-0 items-center justify-end px-4 py-2'>
                  <DocumentActions
                    document={document}
                    alignEnd
                    isConfirming={isConfirming}
                    isOpeningDocument={isOpeningDocument}
                    onConfirm={onConfirm}
                    onDispute={onDispute}
                    onDownload={onDownload}
                  />
                </div>
              </div>
            );
          })}
          {cutRows.map((row, index) => (
            <div
              key={row.number}
              className={cn(
                'grid min-h-[38px] grid-cols-[minmax(0,1fr)_230px] items-center',
                (index > 0 || documents.length > 0) && 'border-t border-border',
              )}
            >
              <div className='flex min-w-0 flex-col justify-center gap-0.5 px-4 py-2'>
                <span className='text-[13px] font-semibold break-words'>{row.line}</span>
                {row.note ? <p className='text-xs text-muted-foreground'>{row.note}</p> : null}
              </div>
              {row.canGenerate ? (
                <div className='flex justify-end px-4 py-2'>
                  <GenerateButton isGenerating={isGenerating} onClick={() => onGenerate(month)} />
                </div>
              ) : null}
            </div>
          ))}
          {canGenerate ? (
            <div
              className={cn(
                'grid grid-cols-[minmax(0,1fr)_230px] items-center py-2',
                documents.length > 0 && 'border-t border-border',
              )}
            >
              <p className='px-4 text-xs text-muted-foreground'>{generateNote}</p>
              <div className='flex justify-end px-4'>
                <GenerateButton isGenerating={isGenerating} onClick={() => onGenerate(month)} />
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function PaymentMonthsList({ months, ...actions }: PaymentMonthsListProps) {
  const { t } = useTranslation();

  return (
    <div className='overflow-hidden rounded-md border bg-white/50'>
      <div className='hidden border-b border-border md:grid md:grid-cols-[140px_110px_minmax(0,1fr)_230px]'>
        <div className='px-4 py-3 text-[13px] font-semibold'>{t('profile:paymentDocuments.columns.period')}</div>
        <div className='px-4 py-3 text-[13px] font-semibold'>{t('profile:paymentDocuments.columns.total')}</div>
        <div className='px-4 py-3 text-[13px] font-semibold'>{t('profile:paymentDocuments.columns.documents')}</div>
        <div className='px-4 py-3' />
      </div>
      {months.map(month => (
        <MonthBlock key={monthKey(month)} month={month} {...actions} />
      ))}
    </div>
  );
}
