'use client';

import type { Product } from '@/lib/types';

interface CardGridProps {
  products: Product[];
  onDetail: (product: Product) => void;
  onDelete: (product: Product) => void;
}

export function CardGrid({ products, onDetail, onDelete }: CardGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {products.map((product) => (
        <article
          key={product.sku}
          className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="flex h-40 items-center justify-center bg-slate-50">
            {/* Plain <img>: product images come from an external CDN. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={product.image}
              alt={product.title}
              loading="lazy"
              className="h-full w-full object-contain p-3"
            />
          </div>
          <div className="flex flex-1 flex-col gap-2 p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="line-clamp-2 text-sm font-semibold text-slate-900">
                {product.title}
              </h3>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                  product.stock > 0
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {product.stock} in stock
              </span>
            </div>
            <p className="font-mono text-xs text-slate-500">{product.sku}</p>
            <p className="text-sm font-medium text-slate-700">
              ${Number(product.price).toFixed(2)}
            </p>
            <div className="mt-auto flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => onDetail(product)}
                className="flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Detail
              </button>
              <button
                type="button"
                onClick={() => onDelete(product)}
                className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
              >
                Delete
              </button>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
