// Small pieces shared by the browsing screens: cover, title and star rating.
import { useState } from "react";

// A cover image, with a plain placeholder when there's no picture or it fails to load.
export function Cover({ url, title, big = false }) {
  const [failed, setFailed] = useState(false);
  const className = big ? "cover cover-big" : "cover";
  if (!url || url.includes("nophoto") || failed) {
    return <div className={`${className} cover-placeholder`} role="img" aria-label={title}>📖</div>;
  }
  return <img className={className} src={url} alt={title} onError={() => setFailed(true)} loading="lazy" />;
}

// Shows the series part of a title, "(The Hunger Games, #1)", smaller.
export function Title({ title, as: Tag = "h3" }) {
  const match = title.match(/^(.*?)\s*(\([^()]*#[^()]*\))$/);
  if (!match) return <Tag className="book-title">{title}</Tag>;
  return (
    <Tag className="book-title">
      {match[1]} <span className="series">{match[2]}</span>
    </Tag>
  );
}

export function Stars({ rating }) {
  if (rating == null) return <p className="muted stars">No rating</p>;
  const full = Math.round(rating);
  return (
    <p className="stars" aria-label={`Rated ${rating} out of 5`}>
      <span className="stars-on">{"★".repeat(full)}</span>
      <span className="stars-off">{"★".repeat(5 - full)}</span>{" "}
      <span className="muted">{rating.toFixed(2)}</span>
    </p>
  );
}
