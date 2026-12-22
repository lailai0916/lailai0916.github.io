import { useEffect, useState } from 'react';
import { translate } from '@docusaurus/Translate';
import { usePrefersReducedMotion } from '@site/src/hooks/usePrefersReducedMotion';
import styles from '../styles.module.css';

const identities = [
  translate({
    id: 'pages.home.identity.student',
    message: 'Student',
  }),
  translate({
    id: 'pages.home.identity.developer',
    message: 'Developer',
  }),
  translate({
    id: 'pages.home.identity.researcher',
    message: 'Researcher',
  }),
  translate({
    id: 'pages.home.identity.designer',
    message: 'Designer',
  }),
  translate({
    id: 'pages.home.identity.oier',
    message: 'OIer',
  }),
];
function useTypewriter(words: string[]) {
  const [index, setIndex] = useState(0);
  const [text, setText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const reduced = usePrefersReducedMotion();
  const currentWord = words[index % words.length];

  useEffect(() => {
    // Reduced-motion users get the role fully typed, no cycling animation.
    if (reduced) {
      setDeleting(false);
      if (text !== currentWord) setText(currentWord);
      return;
    }

    let timer: ReturnType<typeof setTimeout>;

    if (!deleting && text.length < currentWord.length) {
      timer = setTimeout(() => {
        setText(currentWord.slice(0, text.length + 1));
      }, 140);
    } else if (!deleting && text.length === currentWord.length) {
      timer = setTimeout(() => {
        setDeleting(true);
      }, 1200);
    } else if (deleting && text.length > 0) {
      timer = setTimeout(() => {
        setText(currentWord.slice(0, text.length - 1));
      }, 80);
    } else {
      timer = setTimeout(() => {
        setDeleting(false);
        setIndex((prev) => (prev + 1) % words.length);
      }, 300);
    }

    return () => clearTimeout(timer);
  }, [deleting, text, words, currentWord, reduced]);

  return { text, currentWord };
}

export default function IdentityTypewriter() {
  const { text: identity, currentWord } = useTypewriter(identities);
  const roleArticle = /^[aeiou]/i.test(currentWord) ? 'an' : 'a';
  const rolePrefix = translate(
    {
      id: 'pages.home.rolePrefix',
      message: "I'm {article} ",
    },
    { article: roleArticle }
  );
  return (
    <p className={styles.role}>
      {rolePrefix}
      <span className={styles.roleTyping}>{identity}</span>
      <span className={styles.roleCursor} aria-hidden="true" />
    </p>
  );
}
