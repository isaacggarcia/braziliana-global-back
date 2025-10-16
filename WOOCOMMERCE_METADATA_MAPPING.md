# WooCommerce Metadata Mapping - Braziliana Shop

## Overview
This document provides a comprehensive mapping of all WooCommerce metadata tables and fields identified in the `brazilianashop-br.sql` dump. This mapping will be used to update the Prisma schema and services to capture all relevant metadata locally for label generation, NCM storage, tracking codes, and other logistics operations.

## Core WooCommerce Tables Structure

### 1. Orders System

#### wp_wc_orders (Main Orders Table)
```sql
CREATE TABLE `wp_wc_orders` (
  `id` bigint UNSIGNED NOT NULL,
  `status` varchar(20) DEFAULT NULL,
  `currency` varchar(10) DEFAULT NULL,
  `type` varchar(20) DEFAULT NULL,
  `tax_amount` decimal(26,8) DEFAULT NULL,
  `total_amount` decimal(26,8) DEFAULT NULL,
  `customer_id` bigint UNSIGNED DEFAULT NULL,
  `billing_email` varchar(320) DEFAULT NULL,
  `date_created_gmt` datetime DEFAULT NULL,
  `date_updated_gmt` datetime DEFAULT NULL,
  `parent_order_id` bigint UNSIGNED DEFAULT NULL,
  `payment_method` varchar(100) DEFAULT NULL,
  `payment_method_title` text,
  `transaction_id` varchar(100) DEFAULT NULL,
  `ip_address` varchar(100) DEFAULT NULL,
  `user_agent` text,
  `customer_note` text
)
```

#### wp_wc_orders_meta (Order Metadata)
```sql
CREATE TABLE `wp_wc_orders_meta` (
  `id` bigint UNSIGNED NOT NULL,
  `order_id` bigint UNSIGNED DEFAULT NULL,
  `meta_key` varchar(255) DEFAULT NULL,
  `meta_value` text
)
```

#### wp_wc_order_addresses (Order Addresses)
```sql
CREATE TABLE `wp_wc_order_addresses` (
  `id` bigint UNSIGNED NOT NULL,
  `order_id` bigint UNSIGNED NOT NULL,
  `address_type` varchar(20) DEFAULT NULL, -- 'billing' or 'shipping'
  `first_name` text,
  `last_name` text,
  `company` text,
  `address_1` text,
  `address_2` text,
  `city` text,
  `state` text,
  `postcode` text,
  `country` text,
  `email` varchar(320) DEFAULT NULL,
  `phone` varchar(100) DEFAULT NULL
)
```

#### wp_wc_order_product_lookup (Order-Product Relationship)
```sql
CREATE TABLE `wp_wc_order_product_lookup` (
  `order_item_id` bigint UNSIGNED NOT NULL,
  `order_id` bigint UNSIGNED NOT NULL,
  `product_id` bigint UNSIGNED NOT NULL,
  `variation_id` bigint UNSIGNED NOT NULL,
  `customer_id` bigint UNSIGNED DEFAULT NULL,
  `date_created` datetime NOT NULL,
  `product_qty` int NOT NULL,
  `product_net_revenue` double NOT NULL,
  `product_gross_revenue` double NOT NULL,
  `coupon_amount` double NOT NULL,
  `tax_amount` double NOT NULL,
  `shipping_amount` double NOT NULL,
  `shipping_tax_amount` double NOT NULL
)
```

#### wp_wc_order_operational_data (Operational Data)
```sql
CREATE TABLE `wp_wc_order_operational_data` (
  `id` bigint UNSIGNED NOT NULL,
  `order_id` bigint UNSIGNED DEFAULT NULL,
  `created_via` varchar(100) DEFAULT NULL,
  `woocommerce_version` varchar(20) DEFAULT NULL,
  `prices_include_tax` tinyint(1) DEFAULT NULL,
  `coupon_usages_are_counted` tinyint(1) DEFAULT NULL,
  `download_permission_granted` tinyint(1) DEFAULT NULL,
  `cart_hash` varchar(32) DEFAULT NULL,
  `new_order_email_sent` tinyint(1) DEFAULT NULL,
  `order_key` varchar(100) DEFAULT NULL,
  `order_stock_reduced` tinyint(1) DEFAULT NULL,
  `date_paid_gmt` datetime DEFAULT NULL,
  `date_completed_gmt` datetime DEFAULT NULL,
  `shipping_tax_amount` decimal(26,8) DEFAULT NULL,
  `shipping_total_amount` decimal(26,8) DEFAULT NULL,
  `discount_tax_amount` decimal(26,8) DEFAULT NULL,
  `discount_total_amount` decimal(26,8) DEFAULT NULL,
  `recorded_sales` tinyint(1) DEFAULT NULL
)
```

#### wp_wc_order_coupon_lookup (Coupon Usage)
```sql
CREATE TABLE `wp_wc_order_coupon_lookup` (
  `order_id` bigint UNSIGNED NOT NULL,
  `coupon_id` bigint NOT NULL,
  `date_created` datetime NOT NULL,
  `discount_amount` double NOT NULL
)
```

### 2. Order Items System

#### wp_woocommerce_order_items (Order Items)
```sql
CREATE TABLE `wp_woocommerce_order_items` (
  `order_item_id` bigint UNSIGNED NOT NULL,
  `order_item_name` text NOT NULL,
  `order_item_type` varchar(200) NOT NULL DEFAULT '', -- 'line_item', 'fee', 'shipping', 'tax'
  `order_id` bigint UNSIGNED NOT NULL
)
```

### 3. Products System

#### wp_posts (Products are stored as posts with post_type = 'product')
```sql
CREATE TABLE `wp_posts` (
  `ID` bigint UNSIGNED NOT NULL,
  `post_author` bigint UNSIGNED NOT NULL,
  `post_date` datetime NOT NULL,
  `post_date_gmt` datetime NOT NULL,
  `post_content` longtext,
  `post_title` text,
  `post_excerpt` text,
  `post_status` varchar(20) NOT NULL,
  `comment_status` varchar(20) NOT NULL,
  `ping_status` varchar(20) NOT NULL,
  `post_password` varchar(255) NOT NULL,
  `post_name` varchar(200) NOT NULL,
  `to_ping` text,
  `pinged` text,
  `post_modified` datetime NOT NULL,
  `post_modified_gmt` datetime NOT NULL,
  `post_content_filtered` longtext,
  `post_parent` bigint UNSIGNED NOT NULL,
  `guid` varchar(255) NOT NULL,
  `menu_order` int NOT NULL,
  `post_type` varchar(20) NOT NULL,
  `post_mime_type` varchar(100) NOT NULL,
  `comment_count` bigint NOT NULL
)
```

#### wp_postmeta (Product Metadata)
```sql
CREATE TABLE `wp_postmeta` (
  `meta_id` bigint UNSIGNED NOT NULL,
  `post_id` bigint UNSIGNED NOT NULL,
  `meta_key` varchar(255) DEFAULT NULL,
  `meta_value` longtext
)
```

**Key Product Meta Keys:**
- `_price` - Product price
- `_regular_price` - Regular price
- `_sale_price` - Sale price
- `_sku` - Product SKU
- `_weight` - Product weight
- `_length` - Product length
- `_width` - Product width
- `_height` - Product height
- `_stock_quantity` - Stock quantity
- `_stock_status` - Stock status
- `_manage_stock` - Manage stock flag
- `_product_image_gallery` - Gallery image IDs
- `_thumbnail_id` - Featured image ID
- `_product_attributes` - Product attributes
- `_downloadable` - Downloadable flag
- `_virtual` - Virtual product flag
- `_tax_status` - Tax status
- `_tax_class` - Tax class

### 4. Users System

#### wp_users (Customer Data)
```sql
CREATE TABLE `wp_users` (
  `ID` bigint UNSIGNED NOT NULL,
  `user_login` varchar(60) NOT NULL,
  `user_pass` varchar(255) NOT NULL,
  `user_nicename` varchar(50) NOT NULL,
  `user_email` varchar(100) NOT NULL,
  `user_url` varchar(100) NOT NULL,
  `user_registered` datetime NOT NULL,
  `user_activation_key` varchar(255) NOT NULL,
  `user_status` int NOT NULL,
  `display_name` varchar(250) NOT NULL
)
```

#### wp_usermeta (User Metadata)
```sql
CREATE TABLE `wp_usermeta` (
  `umeta_id` bigint UNSIGNED NOT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `meta_key` varchar(255) DEFAULT NULL,
  `meta_value` longtext
)
```

**Key User Meta Keys:**
- `billing_first_name` - Billing first name
- `billing_last_name` - Billing last name
- `billing_company` - Billing company
- `billing_address_1` - Billing address line 1
- `billing_address_2` - Billing address line 2
- `billing_city` - Billing city
- `billing_postcode` - Billing postcode
- `billing_country` - Billing country
- `billing_state` - Billing state
- `billing_phone` - Billing phone
- `billing_email` - Billing email
- `shipping_first_name` - Shipping first name
- `shipping_last_name` - Shipping last name
- `shipping_company` - Shipping company
- `shipping_address_1` - Shipping address line 1
- `shipping_address_2` - Shipping address line 2
- `shipping_city` - Shipping city
- `shipping_postcode` - Shipping postcode
- `shipping_country` - Shipping country
- `shipping_state` - Shipping state

### 5. Shipping System

#### wp_woocommerce_shipping_zones
```sql
CREATE TABLE `wp_woocommerce_shipping_zones` (
  `zone_id` bigint UNSIGNED NOT NULL,
  `zone_name` varchar(200) NOT NULL,
  `zone_order` bigint UNSIGNED NOT NULL
)
```

#### wp_woocommerce_shipping_zone_locations
```sql
CREATE TABLE `wp_woocommerce_shipping_zone_locations` (
  `location_id` bigint UNSIGNED NOT NULL,
  `zone_id` bigint UNSIGNED NOT NULL,
  `location_code` varchar(200) NOT NULL,
  `location_type` varchar(40) NOT NULL
)
```

#### wp_woocommerce_shipping_zone_methods
```sql
CREATE TABLE `wp_woocommerce_shipping_zone_methods` (
  `zone_id` bigint UNSIGNED NOT NULL,
  `instance_id` bigint UNSIGNED NOT NULL,
  `method_id` varchar(200) NOT NULL,
  `method_order` bigint UNSIGNED NOT NULL,
  `is_enabled` tinyint(1) NOT NULL
)
```

### 6. Attributes System

#### wp_woocommerce_attribute_taxonomies
```sql
CREATE TABLE `wp_woocommerce_attribute_taxonomies` (
  `attribute_id` bigint UNSIGNED NOT NULL,
  `attribute_name` varchar(200) NOT NULL,
  `attribute_label` varchar(200) DEFAULT NULL,
  `attribute_type` varchar(20) NOT NULL,
  `attribute_orderby` varchar(20) NOT NULL,
  `attribute_public` int NOT NULL
)
```

### 7. API Keys System

#### wp_woocommerce_api_keys
```sql
CREATE TABLE `wp_woocommerce_api_keys` (
  `key_id` bigint UNSIGNED NOT NULL,
  `user_id` bigint UNSIGNED NOT NULL,
  `description` varchar(200) DEFAULT NULL,
  `permissions` varchar(10) NOT NULL,
  `consumer_key` char(64) NOT NULL,
  `consumer_secret` char(43) NOT NULL,
  `nonces` longtext,
  `truncated_key` char(7) NOT NULL,
  `last_access` datetime DEFAULT NULL
)
```

### 8. Additional Plugin Tables

#### wp_affiliate_wp_affiliates (Affiliate System)
```sql
CREATE TABLE `wp_affiliate_wp_affiliates` (
  `affiliate_id` bigint NOT NULL,
  `rest_id` mediumtext NOT NULL,
  `user_id` bigint NOT NULL,
  `rate` tinytext NOT NULL,
  `rate_type` tinytext NOT NULL,
  `flat_rate_basis` tinytext NOT NULL,
  `earnings` decimal(18,9) NOT NULL,
  `unpaid_earnings` decimal(18,9) NOT NULL,
  `referrals` bigint NOT NULL,
  `visits` bigint NOT NULL,
  `status` tinytext NOT NULL,
  `date_registered` datetime NOT NULL,
  `payment_email` tinytext NOT NULL
)
```

#### wp_affiliate_wp_referrals (Referral Tracking)
```sql
CREATE TABLE `wp_affiliate_wp_referrals` (
  `referral_id` bigint NOT NULL,
  `affiliate_id` bigint NOT NULL,
  `visit_id` bigint NOT NULL,
  `rest_id` mediumtext NOT NULL,
  `customer_id` bigint DEFAULT NULL,
  `parent_id` bigint NOT NULL,
  `description` longtext NOT NULL,
  `status` tinytext NOT NULL,
  `amount` decimal(18,9) NOT NULL,
  `currency` char(3) NOT NULL,
  `custom` mediumtext NOT NULL,
  `context` tinytext NOT NULL,
  `campaign` tinytext NOT NULL,
  `reference` mediumtext NOT NULL,
  `products` longtext NOT NULL,
  `date` datetime NOT NULL
)
```

#### wp_pagamentos_para_woocommerce_com_appmax_payments (Payment Gateway)
```sql
CREATE TABLE `wp_pagamentos_para_woocommerce_com_appmax_payments` (
  `id` bigint NOT NULL,
  `env` enum('test','homol','prod') NOT NULL DEFAULT 'prod',
  `order_id` bigint DEFAULT NULL,
  `transaction_id` varchar(255) DEFAULT NULL,
  `status` varchar(50) DEFAULT NULL,
  `amount` decimal(10,2) DEFAULT NULL,
  `payment_method` varchar(100) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
)
```

## Critical Metadata for Backend Integration

### Order Processing Metadata
1. **Order Status Tracking**: `wp_wc_orders.status`
2. **Payment Information**: `wp_wc_orders.payment_method`, `transaction_id`
3. **Customer Information**: `wp_wc_order_addresses` (billing/shipping)
4. **Order Items**: `wp_woocommerce_order_items` + `wp_wc_order_product_lookup`
5. **Order Metadata**: `wp_wc_orders_meta` (custom fields, tracking codes, etc.)

### Product Information Metadata
1. **Basic Product Data**: `wp_posts` (title, description, status)
2. **Product Specifications**: `wp_postmeta` (price, weight, dimensions, SKU)
3. **Stock Management**: `_stock_quantity`, `_stock_status`, `_manage_stock`
4. **Product Images**: `_thumbnail_id`, `_product_image_gallery`
5. **Product Attributes**: `_product_attributes`, taxonomy terms

### Customer Data Metadata
1. **User Account**: `wp_users` (login, email, registration date)
2. **Billing Address**: `wp_usermeta` (billing_* fields)
3. **Shipping Address**: `wp_usermeta` (shipping_* fields)
4. **Customer Preferences**: Custom meta fields in `wp_usermeta`

### Shipping & Logistics Metadata
1. **Shipping Zones**: `wp_woocommerce_shipping_zones`
2. **Shipping Methods**: `wp_woocommerce_shipping_zone_methods`
3. **Order Shipping Data**: `wp_wc_order_addresses` (shipping type)
4. **Tracking Information**: Custom meta in `wp_wc_orders_meta`

## Image and Media Metadata

### Product Images Structure
From the analysis, product images are stored with comprehensive metadata:

```php
// Example from wp_postmeta for image metadata
'_wp_attachment_metadata' => array(
    'width' => 1400,
    'height' => 867,
    'file' => '2020/10/products-01-1.jpg',
    'filesize' => 96155,
    'sizes' => array(
        'woocommerce_thumbnail' => array(
            'file' => 'products-01-1-300x300.jpg',
            'width' => 300,
            'height' => 300,
            'mime-type' => 'image/jpeg',
            'filesize' => 6932
        ),
        'woocommerce_gallery_thumbnail' => array(
            'file' => 'products-01-1-100x100.jpg',
            'width' => 100,
            'height' => 100,
            'mime-type' => 'image/jpeg',
            'filesize' => 1708
        ),
        'woocommerce_single' => array(
            'file' => 'products-01-1-600x372.jpg',
            'width' => 600,
            'height' => 372,
            'mime-type' => 'image/jpeg',
            'filesize' => 17991
        )
        // ... more sizes
    )
)
```

## Next Steps for Implementation

1. **Update Prisma Schema**: Add all identified metadata fields to existing models
2. **Create Migration Scripts**: Implement database migrations for new fields
3. **Update Service Layer**: Modify WooCommerce sync services to capture all metadata
4. **Implement Data Mapping**: Create mapping functions between WooCommerce and local schema
5. **Add Validation**: Implement validation for all new metadata fields
6. **Update API Endpoints**: Expose new metadata through existing API endpoints

## Priority Fields for Label Generation & Logistics

### High Priority
- Order addresses (billing/shipping)
- Product dimensions and weight
- Order items with quantities
- Customer contact information
- Payment status and method
- Order status tracking

### Medium Priority
- Product images and galleries
- Product attributes and variations
- Shipping methods and zones
- Tax information
- Coupon/discount data

### Low Priority
- Affiliate tracking data
- User preferences
- Historical data
- Plugin-specific metadata

This comprehensive mapping provides the foundation for implementing complete WooCommerce metadata consolidation in the backend system.
