import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { BookCover } from "@/src/components/BookCover";
import { Brand } from "@/src/components/Brand";
import { usePageTitle } from "@/src/lib/usePageTitle";
import { useLibraryStore } from "@/src/store/library";
import type { Book } from "@/src/types";
import { cn } from "@/lib/utils";
import "./story.css";

gsap.registerPlugin(ScrollTrigger);

const FEATURE_DEFS = [
  {
    isbn: "9787020090006",
    chapter: "01",
    kicker: "一座城",
    label: "文学",
    note: "钱锺书以留学归国知识分子的经历为线索，写婚姻、职业与面子，也写人在理想和现实之间的进退。",
  },
  {
    isbn: "9787108009821",
    chapter: "02",
    kicker: "一个朝代",
    label: "历史",
    note: "黄仁宇以 1587 年为切口，从万历皇帝、张居正、海瑞、戚继光等人写起，观察明代制度如何在日常运作中失效。",
  },
  {
    isbn: "9787544860431",
    chapter: "03",
    kicker: "一百三十八亿年",
    label: "科学",
    note: "从宇宙大爆炸、地球形成到生命演化，比尔·布莱森把漫长的科学史讲成一场可以跟上的旅行。",
  },
] as const;

type Feature = {
  isbn: string;
  chapter: string;
  kicker: string;
  label: string;
  note: string;
  book: Book;
};

export function ReaderStory() {
  const books = useLibraryStore((state) => state.books);
  const account = useLibraryStore((state) => state.account);
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const [motion, setMotion] = useState(() => {
    if (typeof window === "undefined") return false;
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
  const isAdmin = account?.role === "admin";

  usePageTitle("馆藏专题");

  const features: Feature[] = FEATURE_DEFS.flatMap((def) => {
    const book = books.find((item) => item.isbn === def.isbn);
    return book ? [{ ...def, book }] : [];
  });
  const featured = features[0];

  useEffect(() => {
    if (isAdmin) navigate("/admin/books", { replace: true });
  }, [isAdmin, navigate]);

  useEffect(() => {
    if (!motion || isAdmin) return;
    const root = rootRef.current;
    if (!root) return;

    const lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    const ticker = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(ticker);
    gsap.ticker.lagSmoothing(0);

    const context = gsap.context(() => {
      const select = gsap.utils.selector(root);
      const hero = select(".story-hero")[0];
      const heroTitle = select(".story-hero-title")[0];
      const aperture = select(".story-aperture")[0];
      const progress = progressRef.current;

      if (hero) {
        gsap.from(select(".story-hero .story-anim"), {
          y: 34,
          opacity: 0,
          duration: 0.85,
          stagger: 0.08,
          ease: "power3.out",
        });
        gsap.to(heroTitle, {
          yPercent: -16,
          opacity: 0.2,
          ease: "none",
          scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: 1 },
        });
        if (aperture) {
          gsap.fromTo(
            aperture,
            { clipPath: "circle(7% at 50% 50%)", scale: 0.92 },
            { clipPath: "circle(75% at 50% 50%)", scale: 1, duration: 1.25, ease: "power3.out" },
          );
          gsap.to(aperture, {
            yPercent: -7,
            rotate: 5,
            ease: "none",
            scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: 1 },
          });
        }
      }

      if (progress) {
        gsap.to(progress, {
          scaleX: 1,
          ease: "none",
          scrollTrigger: { trigger: root, start: "top top", end: "bottom bottom", scrub: 0.2 },
        });
      }

      select(".story-chapter").forEach((section) => {
        const cover = section.querySelector(".story-cover-wrap");
        const rule = section.querySelector(".story-rule");
        const number = section.querySelector(".story-chapter-number");
        const reveals = section.querySelectorAll(".story-reveal");

        gsap.from(reveals, {
          y: 30,
          opacity: 0,
          duration: 0.75,
          stagger: 0.06,
          ease: "power3.out",
          scrollTrigger: { trigger: section, start: "top 74%", once: true },
        });
        if (cover) {
          gsap.from(cover, {
            y: 52,
            opacity: 0,
            duration: 0.9,
            ease: "power3.out",
            scrollTrigger: { trigger: section, start: "top 78%", once: true },
          });
          gsap.to(cover, {
            yPercent: -8,
            ease: "none",
            scrollTrigger: { trigger: section, start: "top bottom", end: "bottom top", scrub: 1 },
          });
        }
        if (rule) {
          gsap.from(rule, {
            scaleX: 0,
            duration: 0.8,
            ease: "power3.inOut",
            scrollTrigger: { trigger: section, start: "top 72%", once: true },
          });
        }
        if (number) {
          gsap.to(number, {
            yPercent: -14,
            ease: "none",
            scrollTrigger: { trigger: section, start: "top bottom", end: "bottom top", scrub: 1 },
          });
        }
      });

      gsap.from(select(".story-finale .story-reveal"), {
        y: 30,
        opacity: 0,
        duration: 0.8,
        stagger: 0.07,
        ease: "power3.out",
        scrollTrigger: { trigger: select(".story-finale")[0], start: "top 76%", once: true },
      });
    }, root);

    return () => {
      context.revert();
      gsap.ticker.remove(ticker);
      lenis.destroy();
      if (progressRef.current) progressRef.current.style.transform = "scaleX(0)";
      ScrollTrigger.refresh();
    };
  }, [motion, isAdmin]);

  if (isAdmin) return null;

  if (!featured) {
    return (
      <div className="story-page story-empty">
        <div>
          <p className="story-overline">馆藏专题</p>
          <h1 className="mt-3 font-serif text-3xl">馆藏数据加载中</h1>
          <Link to="/reader" className="story-cta">
            返回馆藏
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="story-page" ref={rootRef}>
      <a className="story-skip" href="#story-chapters">
        跳过动画 · 直接阅读
      </a>

      <header className="story-header">
        <div className="story-header-inner">
          <Brand tone="dark" subtitle="馆藏专题" />
          <div className="story-header-actions">
            <Link to="/reader">
              <span className="story-back-label">返回</span>馆藏
            </Link>
            <button
              type="button"
              aria-pressed={motion}
              onClick={() => setMotion((value) => !value)}
              className="story-motion-toggle"
            >
              动效 {motion ? "开" : "关"}
            </button>
          </div>
        </div>
      </header>
      <div className="story-progress" aria-hidden="true">
        <div ref={progressRef} className="story-progress-bar" />
      </div>

      <main className="story-main">
        <section className="story-hero" id="story-top">
          <div>
            <p className="story-kicker story-anim">馆藏专题 · 001 / 2026.11</p>
            <h1 className="story-hero-title">
              <span className="story-anim">三种</span>
              <span className="story-anim">尺度</span>
            </h1>
            <p className="story-hero-sub story-anim">
              一座城，一个朝代，
              <br />
              一百三十八亿年。
            </p>
            <p className="story-hero-note story-anim">
              从文学、历史与科学三条路径，读三本馆藏。不是推荐，只是一次进入书架的方式。
            </p>
            <div className="story-hero-actions story-anim">
              <a href="#story-chapters">开始阅读 ↓</a>
              <Link to="/reader/search">浏览全部馆藏</Link>
            </div>
          </div>

          <div className="story-hero-side">
            <div className="story-aperture">
              <div className="story-aperture-cover">
                <BookCover book={featured.book} />
              </div>
            </div>
            <p className="story-aperture-caption">
              {featured.chapter} / {featured.book.title} · {featured.book.author}
            </p>
          </div>

          <div className="story-hero-meta">
            <span>THINK / READ / RETURN</span>
            <span className="story-scroll-cue">SCROLL TO ENTER</span>
          </div>
        </section>

        <div id="story-chapters">
          {features.map((feature, index) => (
            <section
              key={feature.isbn}
              className={cn("story-chapter", index % 2 === 0 ? "is-paper" : "is-ink")}
            >
              <div className="story-chapter-number" aria-hidden="true">
                {feature.chapter}
              </div>
              <div className="story-chapter-inner">
                <div className="story-cover-wrap">
                  <Link to={`/reader/book/${feature.book.id}`} className="story-cover">
                    <BookCover book={feature.book} />
                  </Link>
                  <div className="story-cover-caption">
                    <span>
                      {feature.chapter} / {feature.label}
                    </span>
                    <span>{feature.book.publisher}</span>
                  </div>
                </div>

                <div className="story-copy">
                  <p className="story-overline story-reveal">
                    {feature.chapter} / {feature.kicker}
                  </p>
                  <h2 className="story-chapter-title story-reveal">{feature.book.title}</h2>
                  <p className="story-author story-reveal">
                    {feature.book.author} · {feature.book.category}
                  </p>
                  <div className="story-rule" />
                  <p className="story-quote story-reveal">“{feature.book.summary}”</p>
                  <p className="story-note story-reveal">{feature.note}</p>

                  <dl className="story-meta story-reveal">
                    <div>
                      <dt>出版社</dt>
                      <dd>{feature.book.publisher}</dd>
                    </div>
                    <div>
                      <dt>馆藏</dt>
                      <dd>{feature.book.totalCopies} 册</dd>
                    </div>
                    <div>
                      <dt>可借</dt>
                      <dd>{feature.book.availableCopies} 册</dd>
                    </div>
                  </dl>

                  <Link
                    to={`/reader/book/${feature.book.id}`}
                    className="story-cta story-reveal"
                  >
                    查看馆藏
                    <ArrowUpRight className="size-3.5" />
                  </Link>
                </div>
              </div>
            </section>
          ))}
        </div>

        <section className="story-finale">
          <div className="story-finale-inner">
            <p className="story-overline story-reveal">馆藏专题 · 001 / END</p>
            <h2 className="story-finale-title story-reveal">
              三种尺度，
              <br />
              <em>回到馆藏。</em>
            </h2>
            <div className="story-finale-links story-reveal">
              {features.map((feature) => (
                <Link key={feature.isbn} to={`/reader/book/${feature.book.id}`}>
                  <span>
                    {feature.chapter} / {feature.label}
                  </span>
                  <strong>{feature.book.title}</strong>
                </Link>
              ))}
            </div>
            <div className="story-finale-actions story-reveal">
              <Link to="/reader/search">浏览全部馆藏</Link>
              <a href="#story-top">回到开头 ↑</a>
            </div>
          </div>
          <div className="story-finale-footer">
            <span>拾页图书馆 · 馆藏专题 001</span>
            <span>2026.11</span>
          </div>
        </section>
      </main>
    </div>
  );
}
