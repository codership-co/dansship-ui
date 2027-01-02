import { Button } from 'polpo/components';
import { useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { rewardErrorText } from './reward-text';
import { RewardsCard } from './rewards-card';

import { SpinnerLoader } from '@components/loaders';
import { ConfirmDialog } from '@components/modals';
import { DansshipAPI, type CreateRedemptionPayload, type RedeemableProduct, type RewardClassOffer } from '@core/api';
import { sizedImage } from '@helpers';
import { useCallablePromise, usePromise } from '@hooks';

type Choice = { kind: 'class'; offer: RewardClassOffer } | { kind: 'merch'; offer: RedeemableProduct };

interface RewardsRedeemTabProps {
  /** Students need a paid plan to redeem a class; the team does not. */
  needsPlan: boolean;
  onRedeemed: () => void;
  /** The redemption failed, so the balance on the screen may be old. */
  onFailed: () => void;
}

const choiceKey = (choice: Choice) => (choice.kind === 'merch' ? choice.offer.id : 'class');

/** «Canjear»: a class and the merch this person can get. */
export function RewardsRedeemTab({ needsPlan, onRedeemed, onFailed }: Readonly<RewardsRedeemTabProps>) {
  const { t, i18n } = useTranslation();
  const [choice, setChoice] = useState<Choice | null>(null);
  const { response, isLoading, reFetch } = usePromise(() => DansshipAPI.rewards.getCatalog());
  const { call: redeem, isLoading: isRedeeming } = useCallablePromise((payload: CreateRedemptionPayload) =>
    DansshipAPI.rewards.redeem(payload),
  );
  /*
   * Attempts whose answer never arrived. The API may have charged them, so a
   * retry sends the same id and gets that redemption instead of a new one.
   */
  const unconfirmedIds = useRef(new Map<string, string>());
  const catalog = response?.ok ? response.data : null;

  if (!catalog) {
    return isLoading || !response ? (
      <div className='grid place-content-center py-12'>
        <SpinnerLoader />
      </div>
    ) : (
      <div className='grid justify-items-center gap-3 py-8'>
        <p className='m-0 text-sm text-muted-foreground'>{t('rewards:loadFailed')}</p>
        <Button type='button' color='primary' variant='outlined' size='small' onClick={() => void reFetch()}>
          {t('rewards:retry')}
        </Button>
      </div>
    );
  }

  const reload = () => {
    void reFetch();
    onFailed();
  };

  const confirm = async () => {
    if (!choice) return;

    const key = choiceKey(choice);
    const requestId = unconfirmedIds.current.get(key) ?? crypto.randomUUID();
    const { ok, error, status } = await redeem({
      kind: choice.kind,
      expected_points: choice.offer.points_cost,
      request_id: requestId,
      ...(choice.kind === 'merch' ? { product_id: choice.offer.id } : {}),
    });

    if (!ok && (status === 0 || status >= 500)) {
      unconfirmedIds.current.set(key, requestId);
      toast.error(t('rewards:errors.unconfirmed'));

      return;
    }

    unconfirmedIds.current.delete(key);
    setChoice(null);

    if (!ok) {
      toast.error(rewardErrorText(i18n, error, 'rewards:errors.generic'));
      reload();

      return;
    }

    toast.success(t(`rewards:redeemed.${choice.kind}`));
    onRedeemed();
  };

  const closeDialog = () => {
    if (choice && unconfirmedIds.current.has(choiceKey(choice))) reload();

    setChoice(null);
  };

  const { class_offer: classOffer, products } = catalog;

  return (
    <div className='grid grid-cols-[minmax(0,1fr)] gap-6'>
      <p className='m-0'>
        <Trans
          i18nKey='rewards:catalog.balance'
          count={catalog.balance}
          components={{ strong: <strong className='text-primary' /> }}
        />
      </p>

      {classOffer ? (
        <RewardsCard>
          <h3 className='m-0 text-lg font-semibold'>{t('rewards:catalog.class')}</h3>
          <p className='m-0 text-sm text-muted-foreground'>{classRule(classOffer)}</p>
          {classOffer.classes.length ? (
            <>
              <p className='m-0 text-sm'>
                <strong>{t('rewards:catalog.choose')}</strong>{' '}
                {new Intl.ListFormat('es', { type: 'disjunction' }).format(classOffer.classes.map(item => item.name))}
              </p>
              <div className='flex flex-wrap items-center gap-x-4 gap-y-2'>
                <Button
                  type='button'
                  color='primary'
                  variant='solid'
                  size='small'
                  disabled={classOffer.missing_points > 0}
                  onClick={() => setChoice({ kind: 'class', offer: classOffer })}
                >
                  {t('rewards:catalog.redeemFor', { count: classOffer.points_cost })}
                </Button>
                {classOffer.missing_points > 0 ? (
                  <span className='text-sm text-muted-foreground'>
                    {t('rewards:catalog.missing', { count: classOffer.missing_points })}
                  </span>
                ) : null}
              </div>
            </>
          ) : null}
        </RewardsCard>
      ) : (
        <p className='m-0 text-sm text-muted-foreground'>{t('rewards:catalog.merchOnly')}</p>
      )}

      <section className='grid gap-3'>
        <h3 className='m-0 text-lg font-semibold'>{t('rewards:catalog.merch')}</h3>
        {products.length ? (
          <>
            <ul className='m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-3 p-0 sm:grid-cols-2'>
              {products.map(product => (
                <li key={product.id} className='flex gap-4 rounded-xl border border-border bg-white p-4'>
                  {product.image_url ? (
                    <img
                      src={sizedImage(product.image_url, product.image_sizes, 'small')}
                      alt=''
                      loading='lazy'
                      className='size-20 flex-none rounded-md object-cover'
                    />
                  ) : null}
                  <div className='grid min-w-0 flex-1 content-start gap-2'>
                    <p className='m-0 font-semibold'>{product.name}</p>
                    <p className='m-0 text-sm text-muted-foreground'>{availability(product)}</p>
                    <div>
                      <Button
                        type='button'
                        color='primary'
                        variant='outlined'
                        size='small'
                        disabled={!product.is_available || product.missing_points > 0}
                        aria-label={`${product.name}: ${t('rewards:catalog.redeemFor', { count: product.points_cost })}`}
                        onClick={() => setChoice({ kind: 'merch', offer: product })}
                      >
                        {t('rewards:catalog.redeemFor', { count: product.points_cost })}
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <p className='m-0 text-sm text-muted-foreground'>{t('rewards:catalog.pickup')}</p>
          </>
        ) : (
          <p className='m-0 text-sm text-muted-foreground'>{t('rewards:catalog.merchEmpty')}</p>
        )}
      </section>

      <ConfirmDialog
        open={choice !== null}
        onOpenChange={open => {
          if (!open) closeDialog();
        }}
        onConfirm={confirm}
        title={t('rewards:confirm.title', { count: choice?.offer.points_cost ?? 0 })}
        description={choice ? confirmText(choice) : null}
        confirmLabel={t('rewards:confirm.accept')}
        loadingLabel={t('rewards:confirm.processing')}
        cancelLabel={t('rewards:confirm.back')}
        isLoading={isRedeeming}
      />
    </div>
  );

  function classRule(offer: RewardClassOffer) {
    if (!offer.classes.length) {
      return t(needsPlan && !offer.limited_by_plan ? 'rewards:catalog.classNoPlan' : 'rewards:catalog.classEmpty');
    }

    return offer.limited_by_plan
      ? t('rewards:catalog.classByPlan', { count: offer.validity_days })
      : t('rewards:catalog.classAny', { count: offer.validity_days });
  }

  function availability(product: RedeemableProduct) {
    if (!product.is_available) return t('rewards:catalog.soldOut');

    return product.missing_points > 0
      ? t('rewards:catalog.missing', { count: product.missing_points })
      : t('rewards:catalog.available');
  }

  function confirmText({ kind, offer }: Choice) {
    const text =
      kind === 'class'
        ? t('rewards:confirm.class', { count: offer.validity_days })
        : t('rewards:confirm.merch', { name: offer.name });

    return (
      <>
        {text}
        {offer.balance_after !== null ? (
          <span className='mt-2 block font-medium text-foreground'>
            {t('rewards:confirm.after', { count: offer.balance_after })}
          </span>
        ) : null}
      </>
    );
  }
}
