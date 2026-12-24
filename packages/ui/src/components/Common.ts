import styles from "./Common.module.css";
import frame from "./Page.module.css";
import skeleton from "./Skeleton.module.css";

type Styles = Readonly<Record<string, string>>;

// Classes list and detail pages share across apps: mono and soft text, an
// outbound link, the two-column metrics grid, plain reference tables, a
// folding section. Exported as a module so every app's pages read alike.
export const pageStyles: Styles = styles;

// The classes of the page's own frame (its buttons) and of the loading
// placeholders, for a component outside this package that draws its own.
export const frameStyles: Styles = frame;
export const skeletonStyles: Styles = skeleton;
