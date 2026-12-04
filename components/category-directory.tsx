import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { shopCategories } from "@/lib/products";

const groups = [
  { name: "Clothing", href: "/shop/mens-clothing" },
  { name: "Accessories", href: "/shop/accessories" }
] as const;

export function CategoryDirectory() {
  return <section className="category-directory" aria-label="Shop by category">
    {groups.map(group => <div className="category-directory-group" key={group.name}>
      <div className="category-directory-heading">
        <div><div className="eyebrow">Explore the edit</div><h2>{group.name}</h2></div>
        <Link className="text-link" href={group.href}>View all {group.name.toLowerCase()}</Link>
      </div>
      <div className="category-directory-grid">
        {shopCategories.filter(category => category.group === group.name).map(category =>
          <Link className="category-directory-card" href={`/shop/${category.slug}`} key={category.slug}>
            <Image src={category.image} alt="" fill priority={category.slug === "shirts"} sizes="(max-width: 680px) 48vw, (max-width: 950px) 30vw, 22vw" />
            <span>{category.name}<ArrowRight size={15} /></span>
          </Link>
        )}
      </div>
    </div>)}
  </section>;
}
