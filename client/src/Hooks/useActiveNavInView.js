import { useEffect, useRef } from "react";

// On small screens the sidebar is a row that scrolls sideways. This keeps the
// current page's link in view, without moving the page itself.
const useActiveNavInView = (pathname) => {
  const navRef = useRef(null);
  useEffect(() => {
    const nav = navRef.current;
    const active = nav?.querySelector('[aria-current="page"]');
    if (!nav || !active || nav.scrollWidth <= nav.clientWidth) return;
    const left = active.offsetLeft - nav.offsetLeft;
    nav.scrollLeft = Math.max(0, left - (nav.clientWidth - active.offsetWidth) / 2);
  }, [pathname]);
  return navRef;
};

export default useActiveNavInView;
