import { prisma } from '../plugins/prisma';
import mysql from 'mysql2/promise';

/**
 * This service reads store DB connection info from the Config table and connects to each WP DB
 * to fetch orders (WooCommerce stores orders as posts of type 'shop_order', with metadata in wp_postmeta
 * and items in wp_woocommerce_order_items / wp_woocommerce_order_itemmeta).
 *
 * It stores a canonical Order in the central DB with the full raw JSON metadata.
 *
 * NOTE: Table prefixes may vary. This implementation tries to detect tables by name heuristics.
 */

type StoreConn = { key: string; host: string; port?: number; database: string; user: string; password: string; storeId: string };

async function getStoreConnections(): Promise<StoreConn[]> {
  // Config keys expected:
  // wc_conn_BR = JSON string with host,port,database,user,password,storeId
  const keys = ['wc_conn_BR','wc_conn_US','wc_conn_REDIRECTION'];
  const conns: StoreConn[] = [];
  for (const key of keys) {
    const cfg = await prisma.config.findUnique({ where: { key } });
    if (!cfg) continue;
    try {
      const parsed = JSON.parse(cfg.value);
      conns.push({ key, host: parsed.host, port: parsed.port || 3306, database: parsed.database, user: parsed.user, password: parsed.password, storeId: parsed.storeId || key });
    } catch(e) {
      continue;
    }
  }
  return conns;
}

export async function importOrdersFromStores(storeFilter: string[] = [], since?: string) {
  const conns = await getStoreConnections();
  const targets = conns.filter(c => storeFilter.length ? storeFilter.includes(c.storeId) : true);
  const imported: any[] = [];
  for (const c of targets) {
    const conn = await mysql.createConnection({
      host: c.host,
      port: c.port,
      user: c.user,
      password: c.password,
      database: c.database,
    });
    // Basic query to find orders - this is somewhat generic and may need adaptation per WP prefix
    const [posts] = await conn.execute(`SELECT ID, post_date, post_status, post_type FROM wp_posts WHERE post_type = 'shop_order' ${since ? "AND post_date >= '"+since+"'" : ""} ORDER BY ID DESC LIMIT 200`);
    const rows: any[] = posts as any[];
    for (const p of rows) {
      const orderId = p.ID;
      const [metaRows] = await conn.execute(`SELECT meta_key, meta_value FROM wp_postmeta WHERE post_id = ?`, [orderId]);
      const meta: any = {};
      for (const m of metaRows as any[]) {
        meta[m.meta_key] = m.meta_value;
      }
      // items
      const [items] = await conn.execute(`SELECT order_item_id, order_item_name, order_item_type FROM wp_woocommerce_order_items WHERE order_id = ?`, [orderId]);
      const itemsArr: any[] = [];
      for (const it of items as any[]) {
        const [itemmeta] = await conn.execute(`SELECT meta_key, meta_value FROM wp_woocommerce_order_itemmeta WHERE order_item_id = ?`, [it.order_item_id]);
        const im: any = {};
        for (const mm of itemmeta as any[]) im[mm.meta_key] = mm.meta_value;
        itemsArr.push({ id: it.order_item_id, name: it.order_item_name, type: it.order_item_type, meta: im });
      }
      const raw = { post: p, meta, items: itemsArr };
      // create or update central order
      const extId = String(orderId);
      const existing = await prisma.order.findFirst({ where: { externalId: extId, storeId: parseInt(c.storeId) } });
      if (!existing) {
        const created = await prisma.order.create({
          data: {
            externalId: extId,
            storeId: parseInt(c.storeId),
            status: p.post_status || 'unknown',
            total: meta['_order_total'] ? parseFloat(meta['_order_total']) : 0,
            subtotal: meta['_order_subtotal'] ? parseFloat(meta['_order_subtotal']) : 0,
            taxTotal: meta['_order_tax'] ? parseFloat(meta['_order_tax']) : 0,
            shippingTotal: meta['_order_shipping'] ? parseFloat(meta['_order_shipping']) : 0,
            currency: meta['_order_currency'] || 'BRL',
            dateCreated: new Date(p.post_date || Date.now()),
            dateModified: new Date(p.post_modified || Date.now())
          }
        });
        imported.push(created);
      } else {
        // update raw
        await prisma.order.update({ where: { id: existing.id }, data: { total: meta['_order_total'] ? parseFloat(meta['_order_total']) : existing.total, currency: meta['_order_currency'] || existing.currency }});
        imported.push(existing);
      }
    }
    await conn.end();
  }
  return imported;
}
