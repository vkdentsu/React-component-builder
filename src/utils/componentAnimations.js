export const ANIMATION_OPTIONS = [
  { value: 'none', label: 'None' },
  { value: 'fade', label: 'Fade in' },
  { value: 'slide-up', label: 'Slide up' },
  { value: 'slide-left', label: 'Slide in from left' },
  { value: 'zoom', label: 'Zoom in' },
];

export const COMPONENT_ANIMATION_CSS = `
@keyframes cbFadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes cbSlideUp {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes cbSlideLeft {
  from { opacity: 0; transform: translateX(-20px); }
  to { opacity: 1; transform: translateX(0); }
}
@keyframes cbZoomIn {
  from { opacity: 0; transform: scale(.96); }
  to { opacity: 1; transform: scale(1); }
}
@keyframes cbCarouselFade {
  from { opacity: 0; }
  to { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .cb-carousel-motion { transition: none !important; animation: none !important; }
}
`;

const animationNames = {
  fade: 'cbFadeIn',
  'slide-up': 'cbSlideUp',
  'slide-left': 'cbSlideLeft',
  zoom: 'cbZoomIn',
};

export function getComponentAnimationStyle(element) {
  const animationName = animationNames[element?.animation];
  if (!animationName) return {};

  const duration = Math.max(0.1, Math.min(Number(element.animationDuration) || 0.6, 10));
  const delay = Math.max(0, Math.min(Number(element.animationDelay) || 0, 10));

  return { animation: `${animationName} ${duration}s ease ${delay}s both` };
}
