'use client';

import {Gift} from 'lucide-react';
import type {CSSProperties} from 'react';
import {useId} from 'react';
import Link from 'next/link';
import {Autoplay, Pagination} from 'swiper/modules';
import {Swiper, SwiperSlide} from 'swiper/react';
import 'swiper/css';
import 'swiper/css/pagination';

import './quest-hub-featured.css';

export type QuestHubSlide = {
  id: string;
  ownerAvatar: string;
  ownerName: string;
  title: string;
  reward: string;
  rewardChainIcon?: string;
  ctaLabel: string;
  /** 站内用 `/path`，外链用 `https://...` */
  ctaHref: string;
  banner: string;
  bannerAlt?: string;
};

const GOLD_BADGE = (
  <svg className="owner__verified" viewBox="0 0 24 24" width={16} height={16} aria-hidden>
    <circle cx="12" cy="12" r="11" fill="none" stroke="rgb(212 175 55)" strokeWidth="1.5" />
    <path
      d="M7 12.5l3 3 6-6.5"
      fill="none"
      stroke="rgb(212 175 55)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** TaskOn 同款轮廓（viewBox 1300×423）→ objectBoundingBox 内 scale */
const FEATURED_CLIP_PATH_D =
  'M0 20C0 8.95431 8.95431 0 20 0H1280C1291.05 0 1300 8.95431 1300 20V352C1300 363.046 1291.05 372 1280 372H642.16C636.344 372 630.816 374.532 627.017 378.935L594.983 416.065C591.184 420.468 585.656 423 579.84 423H20C8.95431 423 0 414.046 0 403V20Z';

/** 参考 TaskOn：与参考稿一致，便于视觉还原 */
const DEFAULT_SLIDES: QuestHubSlide[] = [
  {
    id: 's1',
    ownerAvatar:
      'https://img.taskon.xyz/files/image/avatar/13886e5242800f11e070d7ff801baa65.jpeg?imageMogr2/thumbnail/!80x80r',
    ownerName: '合作品牌',
    title: '完成任务赢现金抽奖（人民币）',
    reward: '最高 3,000 元',
    rewardChainIcon: undefined,
    ctaLabel: '立即开始',
    ctaHref: 'https://taskon.xyz/quest/893681527',
    banner:
      'https://img.taskon.xyz/files/image/campaign/358c4a1d6de4515ae44aa63aea65e10d.png?imageMogr2/thumbnail/!600x300r',
    bannerAlt: '品牌活动',
  },
  {
    id: 's2',
    ownerAvatar:
      'https://img.taskon.xyz/files/media/avatar/FQAPvbsVfxw_1759766769034006498.png?imageMogr2/thumbnail/!80x80r',
    ownerName: 'VaultRise 项目',
    title: 'VaultRiseEX 抢先体验 – 加入、验证身份、测试产品，并帮助改进体验。',
    reward: '500 元礼金 + 积分',
    rewardChainIcon: undefined,
    ctaLabel: '立即开始',
    ctaHref: 'https://taskon.xyz/quest/105374723',
    banner:
      'https://img.taskon.xyz/files/image/campaign/89e8f358e03557994252411de5adfc2c.png?imageMogr2/thumbnail/!600x300r',
    bannerAlt: 'VaultRise 活动',
  },
];

function CtaLink({href, label}: {href: string; label: string}) {
  const ext = href.startsWith('http');
  const cls = 'start-now';
  if (ext) {
    return (
      <a className={cls} href={href} target="_blank" rel="noopener noreferrer">
        {label}
      </a>
    );
  }
  return (
    <Link className={cls} href={href}>
      {label}
    </Link>
  );
}

type Props = {
  slides?: QuestHubSlide[];
  /** 与分页条内动画时长一致 */
  autoMs?: number;
};

export default function QuestHubHeroCarousel({slides = DEFAULT_SLIDES, autoMs = 5000}: Props) {
  const delay = autoMs;
  const uid = useId().replace(/:/g, '');
  const clipId = `qhub-featured-clip-${uid}`;
  const clipUrl = `url(#${clipId})`;
  const loopEnabled = slides.length > 2;
  const rewindEnabled = slides.length > 1 && !loopEnabled;

  return (
    <div
      id="featured-campaigns"
      className="featured-campaigns liquid-glass overflow-hidden"
      style={{'--quest-featured-auto': `${delay}ms`} as CSSProperties}
    >
      <svg aria-hidden className="featured-campaigns__clip-defs" width={0} height={0}>
        <defs>
          <clipPath id={clipId} clipPathUnits="objectBoundingBox">
            <path transform="scale(0.0007692307692307692 0.0023640661938534278)" d={FEATURED_CLIP_PATH_D} />
          </clipPath>
        </defs>
      </svg>
      <Swiper
        className="quest-hub-swiper"
        modules={[Autoplay, Pagination]}
        slidesPerView={1}
        spaceBetween={0}
        loop={loopEnabled}
        rewind={rewindEnabled}
        speed={600}
        autoplay={{
          delay,
          disableOnInteraction: false,
          pauseOnMouseEnter: true,
        }}
        pagination={{
          clickable: true,
          renderBullet(index, className) {
            return `<span class="${className}" role="button" tabindex="0" aria-label="Slide ${index + 1}"><div class="swiper-pagination-bullet__card"><div class="swiper-pagination-bullet-active__inner"></div></div></span>`;
          },
        }}
      >
        {slides.map((slide) => (
          <SwiperSlide key={slide.id}>
            <div
              className="swiper-item"
              style={{
                clipPath: clipUrl,
                WebkitClipPath: clipUrl,
              }}
            >
              <div className="swiper-item__media" aria-hidden>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className="swiper-item__banner-image"
                  src={slide.banner}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div className="swiper-item__scrim" aria-hidden />
              <div className="swiper-item__inner">
                <div className="featured-info">
                  <div className="owner">
                    <div className="owner__avatar">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={slide.ownerAvatar} alt="" />
                    </div>
                    <div className="owner__name">{slide.ownerName}</div>
                    {GOLD_BADGE}
                  </div>
                  <div className="title">{slide.title}</div>
                  <div className="reward">
                    <Gift className="reward__icon" strokeWidth={1.5} aria-hidden />
                    <div className="reward__symbol">{slide.reward}</div>
                    {slide.rewardChainIcon ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={slide.rewardChainIcon} alt="" className="reward__chain-icon" />
                    ) : null}
                  </div>
                  <CtaLink href={slide.ctaHref} label={slide.ctaLabel} />
                </div>
              </div>
            </div>
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
}
