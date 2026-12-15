import { getEffectiveConsent, onConsentChange } from "@scripts/consent";

const VIDEO_ID_PATTERN = /^[a-zA-Z0-9_-]{11}$/;
let initialized = false;

export const getYouTubeThumbnailUrl = (id: string): string | null =>
  VIDEO_ID_PATTERN.test(id) ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;

const renderEmbeds = (): void => {
  const allowed = getEffectiveConsent().videos;
  document.querySelectorAll<HTMLElement>(".youtube-embed").forEach((wrapper) => {
    const thumbnail = wrapper.querySelector<HTMLImageElement>(".youtube-embed__thumbnail");
    const button = wrapper.querySelector<HTMLButtonElement>(".youtube-embed__play");
    const placeholder = wrapper.querySelector<HTMLElement>(".youtube-embed__placeholder");
    const thumbnailUrl = getYouTubeThumbnailUrl(wrapper.dataset.videoId ?? "");

    if (!allowed || !thumbnailUrl) {
      wrapper.querySelector(".youtube-embed__iframe")?.remove();
      thumbnail?.removeAttribute("src");
      if (thumbnail) thumbnail.hidden = true;
      if (button) button.hidden = true;
      if (placeholder) placeholder.hidden = false;
      return;
    }

    if (wrapper.querySelector(".youtube-embed__iframe")) {
      if (thumbnail) thumbnail.hidden = true;
      if (button) button.hidden = true;
      if (placeholder) placeholder.hidden = true;
      return;
    }

    if (thumbnail && thumbnail.getAttribute("src") !== thumbnailUrl) thumbnail.src = thumbnailUrl;
    if (thumbnail) thumbnail.hidden = false;
    if (button) button.hidden = false;
    if (placeholder) placeholder.hidden = true;
  });
};

const playVideo = (event: MouseEvent): void => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const button = target.closest<HTMLButtonElement>(".youtube-embed__play");
  const wrapper = button?.closest<HTMLElement>(".youtube-embed");
  const id = wrapper?.dataset.videoId;
  const embedUrl = id && getYouTubeThumbnailUrl(id) ? `https://www.youtube.com/embed/${id}?autoplay=1` : null;
  if (
    !button ||
    !wrapper ||
    wrapper.querySelector(".youtube-embed__iframe") ||
    !embedUrl ||
    !getEffectiveConsent().videos
  )
    return;

  const iframe = document.createElement("iframe");
  iframe.src = embedUrl;
  iframe.title = wrapper.dataset.videoTitle ?? "YouTube video";
  iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
  iframe.allowFullscreen = true;
  iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  iframe.className = "youtube-embed__iframe";
  button.hidden = true;
  const thumbnail = wrapper.querySelector<HTMLImageElement>(".youtube-embed__thumbnail");
  if (thumbnail) thumbnail.hidden = true;
  const placeholder = wrapper.querySelector<HTMLElement>(".youtube-embed__placeholder");
  if (placeholder) placeholder.hidden = true;
  wrapper.appendChild(iframe);
};

export const initializeYouTubeConsent = (): void => {
  if (!initialized) {
    initialized = true;
    onConsentChange(renderEmbeds);
    document.addEventListener("astro:page-load", renderEmbeds);
    document.addEventListener("click", playVideo);
  }
  renderEmbeds();
};
