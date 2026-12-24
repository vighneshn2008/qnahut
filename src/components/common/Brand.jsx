/** The small QNAHUT mark on everything the audience and the teams see. */

const logo = `${import.meta.env.BASE_URL}favicon.svg`;

/** The mark by itself, such as on the frame of the big screen. */
export function BrandMark({ className = '' }) {
  return (
    <span className={`brand-mark ${className}`}>
      <img src={logo} alt="" />
      QNAHUT
    </span>
  );
}

/** The line in the corner of the big screen and at the foot of the phones. */
export function PoweredBy({ className = '' }) {
  return (
    <p className={`powered ${className}`}>
      Powered by <BrandMark />
    </p>
  );
}
