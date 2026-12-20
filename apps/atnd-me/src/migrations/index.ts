import * as migration_20260120_171611 from './20260120_171611'
import * as migration_20260120_200612 from './20260120_200612'
import * as migration_20260121_111436 from './20260121_111436'
import * as migration_20260121_121713 from './20260121_121713'
import * as migration_20260121_173503 from './20260121_173503'
import * as migration_20260121_193838_fix_scheduler_constraint from './20260121_193838_fix_scheduler_constraint'
import * as migration_20260121_200000 from './20260121_200000'
import * as migration_20260121_230713 from './20260121_230713'
import * as migration_20260122_081324_tenant_scoped_page_slugs from './20260122_081324_tenant_scoped_page_slugs'
import * as migration_20260127_booking_transactions_table from './20260127_booking_transactions_table'
import * as migration_20260127_bookings_payment_method_used from './20260127_bookings_payment_method_used'
import * as migration_20260127_class_options_allowed_class_passes from './20260127_class_options_allowed_class_passes'
import * as migration_20260127_class_options_payment_methods from './20260127_class_options_payment_methods'
import * as migration_20260127_class_passes_table from './20260127_class_passes_table'
import * as migration_20260127_lock_rels_booking_collections from './20260127_lock_rels_booking_collections'
import * as migration_20260127_platform_fees_global from './20260127_platform_fees_global'
import * as migration_20260127_tenant_stripe_connect_fields from './20260127_tenant_stripe_connect_fields'
import * as migration_20260127_tenants_class_pass_settings from './20260127_tenants_class_pass_settings'
import * as migration_20260128_class_pass_types_allow_multiple from './20260128_class_pass_types_allow_multiple'
import * as migration_20260129_095208 from './20260129_095208'
import * as migration_20260129_booking_transactions_subscription from './20260129_booking_transactions_subscription'
import * as migration_20260129_bookings_rels from './20260129_bookings_rels'
import * as migration_20260129_bookings_subscription_id_used from './20260129_bookings_subscription_id_used'
import * as migration_20260129_class_pass_types_price_in_euros from './20260129_class_pass_types_price_in_euros'
import * as migration_20260129_memberships_allow_multiple_per_timeslot from './20260129_memberships_allow_multiple_per_timeslot'
import * as migration_20260210_064706 from './20260210_064706'
import * as migration_20260210_drop_pages_generate_slug from './20260210_drop_pages_generate_slug'
import * as migration_20260210_drop_payment_methods_allowed_class_passes from './20260210_drop_payment_methods_allowed_class_passes'
import * as migration_20260211_144828 from './20260211_144828'
import * as migration_20260211_180330 from './20260211_180330'
import * as migration_20260211_183431 from './20260211_183431'
import * as migration_20260211_drop_pages_version_tenant_slug_unique from './20260211_drop_pages_version_tenant_slug_unique'
import * as migration_20260211_tenants_allowed_blocks from './20260211_tenants_allowed_blocks'
import * as migration_20260211_users_stripe_customer_id from './20260211_users_stripe_customer_id'
import * as migration_20260213_171100 from './20260213_171100'
import * as migration_20260216_booking_transactions_booking_id_cascade from './20260216_booking_transactions_booking_id_cascade'
import * as migration_20260216_class_options_tenant_scoped_name_unique from './20260216_class_options_tenant_scoped_name_unique'
import * as migration_20260217_125426 from './20260217_125426'
import * as migration_20260217_172716 from './20260217_172716'
import * as migration_20260217_navbar_nav_items_icon from './20260217_navbar_nav_items_icon'
import * as migration_20260217_pages_blocks_hero_with_location from './20260217_pages_blocks_hero_with_location'
import * as migration_20260217_pages_blocks_tenant_scoped_schedule from './20260217_pages_blocks_tenant_scoped_schedule'
import * as migration_20260217_plans_class_pass_types_deleted_at from './20260217_plans_class_pass_types_deleted_at'
import * as migration_20260219_145944 from './20260219_145944'
import * as migration_20260219_145952 from './20260219_145952'
import * as migration_20260219_180812 from './20260219_180812'
import * as migration_20260220_145540 from './20260220_145540'
import * as migration_20260220_182834 from './20260220_182834'
import * as migration_20260220_drop_case_studies_company_logo_fk from './20260220_drop_case_studies_company_logo_fk'
import * as migration_20260220_fix_case_studies_company_logo_fk from './20260220_fix_case_studies_company_logo_fk'
import * as migration_20260220_fix_case_studies_push_v2 from './20260220_fix_case_studies_push_v2'
import * as migration_20260220_fix_schema_push_constraints from './20260220_fix_schema_push_constraints'
import * as migration_20260225_forms_tenant_id from './20260225_forms_tenant_id'
import * as migration_20260226_users_stripe_customers_table from './20260226_users_stripe_customers_table'
import * as migration_20260227_111125 from './20260227_111125'
import * as migration_20260227_subscriptions_connect_fields from './20260227_subscriptions_connect_fields'
import * as migration_20260304_pages_blocks_bru_grappling from './20260304_pages_blocks_bru_grappling'
import * as migration_20260305_footer_nav_items_icon from './20260305_footer_nav_items_icon'
import * as migration_20260305_footer_styling_padding from './20260305_footer_styling_padding'
import * as migration_20260318_tenants_apple_pay_domain_association from './20260318_tenants_apple_pay_domain_association'
import * as migration_20260319_131730_clHeroLoc_pages_block from './20260319_131730_clHeroLoc_pages_block'
import * as migration_20260319_170000_heroWithLocation_allowed_block from './20260319_170000_heroWithLocation_allowed_block'
import * as migration_20260319_footer_nav_items_icon_location from './20260319_footer_nav_items_icon_location'
import * as migration_20260319_media_is_public from './20260319_media_is_public'
import * as migration_20260319_media_tenant_id from './20260319_media_tenant_id'
import * as migration_20260325_tenants_timezone from './20260325_tenants_timezone'
import * as migration_20260326_form_submissions_tenant_id from './20260326_form_submissions_tenant_id'
import * as migration_20260329_162234 from './20260329_162234'
import * as migration_20260329_202734 from './20260329_202734'
import * as migration_20260331_125424 from './20260331_125424'
import * as migration_20260409000000_roles_and_booking_collection_tables from './20260409000000_roles_and_booking_collection_tables'
import * as migration_20260409000001_roles_data_and_booking_table_renames from './20260409000001_roles_data_and_booking_table_renames'
import * as migration_20260409_144441 from './20260409_144441'
import * as migration_20260409_152419 from './20260409_152419'
import * as migration_20260409_posts_tenant_scoped from './20260409_posts_tenant_scoped'
import * as migration_20260410_add_two_column_layout_enum from './20260410_add_two_column_layout_enum'
import * as migration_20260410_bookings_timeslot_id from './20260410_bookings_timeslot_id'
import * as migration_20260410_drop_posts_generate_slug from './20260410_drop_posts_generate_slug'
import * as migration_20260410_ensure_class_pass_types_allow_multiple_column from './20260410_ensure_class_pass_types_allow_multiple_column'
import * as migration_20260410_rename_dh_dashboard_to_two_column_layout from './20260410_rename_dh_dashboard_to_two_column_layout'
import * as migration_20260410_timeslots_event_type_id from './20260410_timeslots_event_type_id'
import * as migration_20260410_timeslots_staff_member_id from './20260410_timeslots_staff_member_id'
import * as migration_20260411_analytics_compound_indexes from './20260411_analytics_compound_indexes'
import * as migration_20260412_001754 from './20260412_001754'
import * as migration_20260412_users_role_tenant_admin_to_admin from './20260412_users_role_tenant_admin_to_admin'
import * as migration_20260413_110320 from './20260413_110320'
import * as migration_20260413_drop_users_roles_merge_into_users_role from './20260413_drop_users_roles_merge_into_users_role'
import * as migration_20260414_155751_croi_lan_sauna_blocks from './20260414_155751_croi_lan_sauna_blocks'
import * as migration_20260414_ensure_pages_blocks_dh_live_schedule_tenant_id from './20260414_ensure_pages_blocks_dh_live_schedule_tenant_id'
import * as migration_20260415_ensure_payload_jobs_task_slug_enum_values from './20260415_ensure_payload_jobs_task_slug_enum_values'
import * as migration_20260415_payload_locked_documents_rels_staff_members_id from './20260415_payload_locked_documents_rels_staff_members_id'
import * as migration_20260416_repair_timeslots_staff_event_locked_docs_rels from './20260416_repair_timeslots_staff_event_locked_docs_rels'
import * as migration_20260417_ensure_timeslots_staff_event_type_columns from './20260417_ensure_timeslots_staff_event_type_columns'
import * as migration_20260418_rename_legacy_staff_hyphen_table from './20260418_rename_legacy_staff_hyphen_table'
import * as migration_20260420_repair_create_staff_members_table from './20260420_repair_create_staff_members_table'
import * as migration_20260421_scheduler_time_slot_staff_member_column from './20260421_scheduler_time_slot_staff_member_column'
import * as migration_20260422_pages_require_auth from './20260422_pages_require_auth'
import * as migration_20260423_class_pass_types_days_until_expiration from './20260423_class_pass_types_days_until_expiration'
import * as migration_20260424_cl_find_sanctuary_map_embed_url from './20260424_cl_find_sanctuary_map_embed_url'
import * as migration_20260425_bookings_tenant_user_id_idx from './20260425_bookings_tenant_user_id_idx'
import * as migration_20260425_cl_sauna_benefits_background_image_id from './20260425_cl_sauna_benefits_background_image_id'
import * as migration_20260425_cl_sauna_benefits_tagline from './20260425_cl_sauna_benefits_tagline'
import * as migration_20260507_000001_max_bookings_per_timeslot from './20260507_000001_max_bookings_per_timeslot'
import * as migration_20260507_000002_class_pass_types_max_bookings_default_null from './20260507_000002_class_pass_types_max_bookings_default_null'
import * as migration_20260512_000001_discount_codes_skip_sync from './20260512_000001_discount_codes_skip_sync'
import * as migration_20260512_120001_locations_branch_collection from './20260512_120001_locations_branch_collection'
import * as migration_20260513_000001_timeslots_branch_id from './20260513_000001_timeslots_branch_id'
import * as migration_20260522_drop_drop_ins_payment_methods from './20260522_drop_drop_ins_payment_methods'
import * as migration_20260523_000002_booking_checkout_holds from './20260523_000002_booking_checkout_holds'
import * as migration_20260523_000003_booking_checkout_holds_lock_rels from './20260523_000003_booking_checkout_holds_lock_rels'
import * as migration_20260523_tenants_booking_theme from './20260523_tenants_booking_theme'
import * as migration_20260526_000001_class_pass_types_drop_slug from './20260526_000001_class_pass_types_drop_slug'
import * as migration_20260527_000001_tenants_apex_domain from './20260527_000001_tenants_apex_domain'
import * as migration_20260602_180000_simple_about_block_tables from './20260602_180000_simple_about_block_tables'
import * as migration_20260608_tenants_checkout_legal from './20260608_tenants_checkout_legal'
import * as migration_20260610_repair_tenants_checkout_legal_documents from './20260610_repair_tenants_checkout_legal_documents'
import * as migration_20260612_phase7_users_locations_location_manager_role from './20260612_phase7_users_locations_location_manager_role'
import * as migration_20260613_scheduler_branch_id from './20260613_scheduler_branch_id'
import * as migration_20260614_schedule_block_default_location from './20260614_schedule_block_default_location'
import * as migration_20260614_scheduler_multi_location from './20260614_scheduler_multi_location'
import * as migration_20260615_140000_scheduler_generation_progress from './20260615_140000_scheduler_generation_progress'
import * as migration_20260615_ensure_production_schema_repairs from './20260615_ensure_production_schema_repairs'
import * as migration_20260615_locations_default_for_schedule from './20260615_locations_default_for_schedule'
import * as migration_20260617_090000_booking_transactions_booking_id_fk_cascade from './20260617_090000_booking_transactions_booking_id_fk_cascade'
import * as migration_20260617_102500_scheduler_title_default from './20260617_102500_scheduler_title_default'
import * as migration_20260618_000001_plans_footer_text from './20260618_000001_plans_footer_text'
import * as migration_20260622_000001_class_passes_drop_price from './20260622_000001_class_passes_drop_price'
import * as migration_20260623_scheduler_last_generation_job_id from './20260623_scheduler_last_generation_job_id'
import * as migration_20260624_000001_users_tenant_roles from './20260624_000001_users_tenant_roles'
import * as migration_20260625_000001_create_users_tenants_roles from './20260625_000001_create_users_tenants_roles'
import * as migration_20260709_000001_hw_hero_services_block from './20260709_000001_hw_hero_services_block'
import * as migration_20260709_000002_hw_hero_services_link_field from './20260709_000002_hw_hero_services_link_field'
import * as migration_20260709_000003_hero_sched_sanc_location_field from './20260709_000003_hero_sched_sanc_location_field'
import * as migration_20260709_000004_hero_sched_sanc_location_has_many from './20260709_000004_hero_sched_sanc_location_has_many'
import * as migration_20260709_000005_pages_rels_hero_sched_locations from './20260709_000005_pages_rels_hero_sched_locations'
import * as migration_20260710_000001_schedule_blocks_booking_theme from './20260710_000001_schedule_blocks_booking_theme'
import * as migration_20260710_000002_schedule_block_location_has_many from './20260710_000002_schedule_block_location_has_many'
import * as migration_20260710_000003_drop_locations_default_for_schedule from './20260710_000003_drop_locations_default_for_schedule'
import * as migration_20260711_000001_event_types_post_booking_email from './20260711_000001_event_types_post_booking_email'
import * as migration_20260711_000002_post_booking_email_deliveries from './20260711_000002_post_booking_email_deliveries'
import * as migration_20260711_000003_send_post_booking_email_job_enum from './20260711_000003_send_post_booking_email_job_enum'
import * as migration_20260711_000004_post_booking_email_cancel_support from './20260711_000004_post_booking_email_cancel_support'
import * as migration_20260711_000005_post_booking_email_delivery_event_type_unique from './20260711_000005_post_booking_email_delivery_event_type_unique'
import * as migration_20260711_000006_event_types_post_booking_emails_array from './20260711_000006_event_types_post_booking_emails_array'
import * as migration_20260711_000007_post_booking_email_delivery_config_id from './20260711_000007_post_booking_email_delivery_config_id'
import * as migration_20260714_113446 from './20260714_113446'
import * as migration_20260718_000001_discount_codes_remainder_lineage from './20260718_000001_discount_codes_remainder_lineage'
import * as migration_20260718_000002_discount_codes_times_redeemed from './20260718_000002_discount_codes_times_redeemed'
import * as migration_20260728_000001_discount_codes_checkout_gift_credit from './20260728_000001_discount_codes_checkout_gift_credit'
import * as migration_20260728_000002_gift_voucher_checkout_block from './20260728_000002_gift_voucher_checkout_block'
import * as migration_20260728_000003_platform_fees_gift_voucher_percent from './20260728_000003_platform_fees_gift_voucher_percent'
import * as migration_20260728_000004_timeslots_event_page_fields from './20260728_000004_timeslots_event_page_fields'
import * as migration_20260728_000005_pages_blocks_event from './20260728_000005_pages_blocks_event'
import * as migration_20260728_000006_drop_timeslots_event_page_fields from './20260728_000006_drop_timeslots_event_page_fields'
import * as migration_20260728_000007_event_block_marketing_fields from './20260728_000007_event_block_marketing_fields'
import * as migration_20260728_000008_event_block_event_type_field from './20260728_000008_event_block_event_type_field'
import * as migration_20260729_000001_timeslots_admin_title from './20260729_000001_timeslots_admin_title'
import * as migration_20260729_000002_event_block_timeslot_date from './20260729_000002_event_block_timeslot_date'
import * as migration_20260729_000003_courses_and_enrollments from './20260729_000003_courses_and_enrollments'
import * as migration_20260729_000004_course_emails_and_deliveries from './20260729_000004_course_emails_and_deliveries'
import * as migration_20260729_000005_platform_fees_course_percent from './20260729_000005_platform_fees_course_percent'
import * as migration_20260729_000006_backfill_timeslots_admin_title from './20260729_000006_backfill_timeslots_admin_title'
import * as migration_20260729_000007_checkout_hold_session_released from './20260729_000007_checkout_hold_session_released'
import * as migration_20260730_000001_courses_access_window_mode from './20260730_000001_courses_access_window_mode'
import * as migration_20260730_000002_courses_cover_image from './20260730_000002_courses_cover_image'
import * as migration_20260730_000003_courses_about_richtext from './20260730_000003_courses_about_richtext'
import * as migration_20260730_000004_emergency_contacts from './20260730_000004_emergency_contacts'
import * as migration_20260730_000005_emergency_contact_form_block from './20260730_000005_emergency_contact_form_block'
import * as migration_20260731_000001_link_button_colors from './20260731_000001_link_button_colors'
import * as migration_20260731_000002_drop_in_once_per_user from './20260731_000002_drop_in_once_per_user'
import * as migration_20260806_000001_tenants_email_domain_verification from './20260806_000001_tenants_email_domain_verification'
import * as migration_20260808_000001_staff_members_to_users from './20260808_000001_staff_members_to_users'
import * as migration_20260808_000002_pages_rels_tenant_scoped_schedule_tenants from './20260808_000002_pages_rels_tenant_scoped_schedule_tenants'
import * as migration_20260811_000001_tenants_refund_policy from './20260811_000001_tenants_refund_policy'
import * as migration_20260812_000001_courses_footer_richtext from './20260812_000001_courses_footer_richtext'
import * as migration_20260721_000001_marketing_hero_show_username_claim from './20260721_000001_marketing_hero_show_username_claim'
import * as migration_20260721_000002_hero_sched_display_heading from './20260721_000002_hero_sched_display_heading'
import * as migration_20260721_000003_tenants_onboarding_site_viewed from './20260721_000003_tenants_onboarding_site_viewed'
import * as migration_20260721_000004_users_onboarding_password_set from './20260721_000004_users_onboarding_password_set'
import * as migration_20260721_000005_navbar_show_sign_in from './20260721_000005_navbar_show_sign_in'
import * as migration_20260724_drop_posts_version_tenant_slug_unique from './20260724_drop_posts_version_tenant_slug_unique'
import * as migration_20260726_125348 from './20260726_125348'
import * as migration_20260726_140000_case_studies_richtext_descriptions from './20260726_140000_case_studies_richtext_descriptions'
import * as migration_20260901_000001_bookings_course_enrollment_payment_method from './20260901_000001_bookings_course_enrollment_payment_method'
import * as migration_20260901_000002_course_enrollment_booking_transactions from './20260901_000002_course_enrollment_booking_transactions'
import * as migration_20260916_000001_booking_transactions_amount_cents from './20260916_000001_booking_transactions_amount_cents'
import * as migration_20260928_000001_kyuzo_hero_block from './20260928_000001_kyuzo_hero_block'
import * as migration_20260928_000002_enable_kyuzo_hero_for_darkhorse from './20260928_000002_enable_kyuzo_hero_for_darkhorse'
import * as migration_20260928_000003_kyuzo_hero_customization from './20260928_000003_kyuzo_hero_customization'
import * as migration_20260928_000004_fix_kyuzo_hero_color_columns from './20260928_000004_fix_kyuzo_hero_color_columns'
import * as migration_20260928_000005_kyuzo_hero_ctas_array from './20260928_000005_kyuzo_hero_ctas_array'
import * as migration_20261008_000001_tenants_alias_hosts from './20261008_000001_tenants_alias_hosts'
import * as migration_20261013_000001_migrate_tenant_public_hosts from './20261013_000001_migrate_tenant_public_hosts'
import * as migration_20261016_000001_tenants_hostname_list from './20261016_000001_tenants_hostname_list'
import * as migration_20261016_000002_migrate_hostname_list from './20261016_000002_migrate_hostname_list'
import * as migration_20261017_000001_drop_legacy_declaration_fields from './20261017_000001_drop_legacy_declaration_fields'
import * as migration_20261020_000001_booking_transactions_branch_id from './20261020_000001_booking_transactions_branch_id'
import * as migration_20261020_000002_branch_ledger_columns from './20261020_000002_branch_ledger_columns'
import * as migration_20261022_000001_product_allowed_event_types from './20261022_000001_product_allowed_event_types'
import * as migration_20261023_000001_event_type_override_max_bookings from './20261023_000001_event_type_override_max_bookings'
import * as migration_20261023_000002_event_type_override_session_interval from './20261023_000002_event_type_override_session_interval'
import * as migration_20261023_000003_drop_event_type_allowed_courses from './20261023_000003_drop_event_type_allowed_courses'
import * as migration_20261023_000004_event_type_override_pools from './20261023_000004_event_type_override_pools'
import * as migration_20261124_000001_class_pass_checkout_block from './20261124_000001_class_pass_checkout_block'
import * as migration_20261125_000001_subscription_checkout_block from './20261125_000001_subscription_checkout_block'
import * as migration_20261214_000001_password_reset_requested_at from './20261214_000001_password_reset_requested_at'
import * as migration_20261215_000001_ffn_blocks from './20261215_000001_ffn_blocks'
import * as migration_20261215_000002_dh_pricing_popular from './20261215_000002_dh_pricing_popular'
import * as migration_20261216_000001_ffn_hero_background_video from './20261216_000001_ffn_hero_background_video'
import * as migration_20261217_000001_media_object_key from './20261217_000001_media_object_key'
import * as migration_20261220_000001_tenant_mcp_oauth from './20261220_000001_tenant_mcp_oauth'
import * as migration_20261220_000002_mcp_oauth_resource_scopes from './20261220_000002_mcp_oauth_resource_scopes'

export const migrations = [
  {
    up: migration_20260120_171611.up,
    down: migration_20260120_171611.down,
    name: '20260120_171611',
  },
  {
    up: migration_20260120_200612.up,
    down: migration_20260120_200612.down,
    name: '20260120_200612',
  },
  {
    up: migration_20260121_111436.up,
    down: migration_20260121_111436.down,
    name: '20260121_111436',
  },
  {
    up: migration_20260121_121713.up,
    down: migration_20260121_121713.down,
    name: '20260121_121713',
  },
  {
    up: migration_20260121_173503.up,
    down: migration_20260121_173503.down,
    name: '20260121_173503',
  },
  {
    up: migration_20260121_193838_fix_scheduler_constraint.up,
    down: migration_20260121_193838_fix_scheduler_constraint.down,
    name: '20260121_193838_fix_scheduler_constraint',
  },
  {
    up: migration_20260121_200000.up,
    down: migration_20260121_200000.down,
    name: '20260121_200000',
  },
  {
    up: migration_20260121_230713.up,
    down: migration_20260121_230713.down,
    name: '20260121_230713',
  },
  {
    up: migration_20260122_081324_tenant_scoped_page_slugs.up,
    down: migration_20260122_081324_tenant_scoped_page_slugs.down,
    name: '20260122_081324_tenant_scoped_page_slugs',
  },
  {
    up: migration_20260127_booking_transactions_table.up,
    down: migration_20260127_booking_transactions_table.down,
    name: '20260127_booking_transactions_table',
  },
  {
    up: migration_20260127_bookings_payment_method_used.up,
    down: migration_20260127_bookings_payment_method_used.down,
    name: '20260127_bookings_payment_method_used',
  },
  {
    up: migration_20260127_class_options_allowed_class_passes.up,
    down: migration_20260127_class_options_allowed_class_passes.down,
    name: '20260127_class_options_allowed_class_passes',
  },
  {
    up: migration_20260127_class_options_payment_methods.up,
    down: migration_20260127_class_options_payment_methods.down,
    name: '20260127_class_options_payment_methods',
  },
  {
    up: migration_20260127_class_passes_table.up,
    down: migration_20260127_class_passes_table.down,
    name: '20260127_class_passes_table',
  },
  {
    up: migration_20260127_lock_rels_booking_collections.up,
    down: migration_20260127_lock_rels_booking_collections.down,
    name: '20260127_lock_rels_booking_collections',
  },
  {
    up: migration_20260127_platform_fees_global.up,
    down: migration_20260127_platform_fees_global.down,
    name: '20260127_platform_fees_global',
  },
  {
    up: migration_20260127_tenant_stripe_connect_fields.up,
    down: migration_20260127_tenant_stripe_connect_fields.down,
    name: '20260127_tenant_stripe_connect_fields',
  },
  {
    up: migration_20260127_tenants_class_pass_settings.up,
    down: migration_20260127_tenants_class_pass_settings.down,
    name: '20260127_tenants_class_pass_settings',
  },
  {
    up: migration_20260128_class_pass_types_allow_multiple.up,
    down: migration_20260128_class_pass_types_allow_multiple.down,
    name: '20260128_class_pass_types_allow_multiple',
  },
  {
    up: migration_20260129_095208.up,
    down: migration_20260129_095208.down,
    name: '20260129_095208',
  },
  {
    up: migration_20260129_booking_transactions_subscription.up,
    down: migration_20260129_booking_transactions_subscription.down,
    name: '20260129_booking_transactions_subscription',
  },
  {
    up: migration_20260129_bookings_rels.up,
    down: migration_20260129_bookings_rels.down,
    name: '20260129_bookings_rels',
  },
  {
    up: migration_20260129_bookings_subscription_id_used.up,
    down: migration_20260129_bookings_subscription_id_used.down,
    name: '20260129_bookings_subscription_id_used',
  },
  {
    up: migration_20260129_class_pass_types_price_in_euros.up,
    down: migration_20260129_class_pass_types_price_in_euros.down,
    name: '20260129_class_pass_types_price_in_euros',
  },
  {
    up: migration_20260129_memberships_allow_multiple_per_timeslot.up,
    down: migration_20260129_memberships_allow_multiple_per_timeslot.down,
    name: '20260129_memberships_allow_multiple_per_timeslot',
  },
  {
    up: migration_20260210_064706.up,
    down: migration_20260210_064706.down,
    name: '20260210_064706',
  },
  {
    up: migration_20260210_drop_pages_generate_slug.up,
    down: migration_20260210_drop_pages_generate_slug.down,
    name: '20260210_drop_pages_generate_slug',
  },
  {
    up: migration_20260210_drop_payment_methods_allowed_class_passes.up,
    down: migration_20260210_drop_payment_methods_allowed_class_passes.down,
    name: '20260210_drop_payment_methods_allowed_class_passes',
  },
  {
    up: migration_20260211_144828.up,
    down: migration_20260211_144828.down,
    name: '20260211_144828',
  },
  {
    up: migration_20260211_180330.up,
    down: migration_20260211_180330.down,
    name: '20260211_180330',
  },
  {
    up: migration_20260211_183431.up,
    down: migration_20260211_183431.down,
    name: '20260211_183431',
  },
  {
    up: migration_20260211_drop_pages_version_tenant_slug_unique.up,
    down: migration_20260211_drop_pages_version_tenant_slug_unique.down,
    name: '20260211_drop_pages_version_tenant_slug_unique',
  },
  {
    up: migration_20260211_tenants_allowed_blocks.up,
    down: migration_20260211_tenants_allowed_blocks.down,
    name: '20260211_tenants_allowed_blocks',
  },
  {
    up: migration_20260211_users_stripe_customer_id.up,
    down: migration_20260211_users_stripe_customer_id.down,
    name: '20260211_users_stripe_customer_id',
  },
  {
    up: migration_20260213_171100.up,
    down: migration_20260213_171100.down,
    name: '20260213_171100',
  },
  {
    up: migration_20260216_booking_transactions_booking_id_cascade.up,
    down: migration_20260216_booking_transactions_booking_id_cascade.down,
    name: '20260216_booking_transactions_booking_id_cascade',
  },
  {
    up: migration_20260216_class_options_tenant_scoped_name_unique.up,
    down: migration_20260216_class_options_tenant_scoped_name_unique.down,
    name: '20260216_class_options_tenant_scoped_name_unique',
  },
  {
    up: migration_20260217_125426.up,
    down: migration_20260217_125426.down,
    name: '20260217_125426',
  },
  {
    up: migration_20260217_172716.up,
    down: migration_20260217_172716.down,
    name: '20260217_172716',
  },
  {
    up: migration_20260217_navbar_nav_items_icon.up,
    down: migration_20260217_navbar_nav_items_icon.down,
    name: '20260217_navbar_nav_items_icon',
  },
  {
    up: migration_20260217_pages_blocks_hero_with_location.up,
    down: migration_20260217_pages_blocks_hero_with_location.down,
    name: '20260217_pages_blocks_hero_with_location',
  },
  {
    up: migration_20260217_pages_blocks_tenant_scoped_schedule.up,
    down: migration_20260217_pages_blocks_tenant_scoped_schedule.down,
    name: '20260217_pages_blocks_tenant_scoped_schedule',
  },
  {
    up: migration_20260217_plans_class_pass_types_deleted_at.up,
    down: migration_20260217_plans_class_pass_types_deleted_at.down,
    name: '20260217_plans_class_pass_types_deleted_at',
  },
  {
    up: migration_20260219_145944.up,
    down: migration_20260219_145944.down,
    name: '20260219_145944',
  },
  {
    up: migration_20260219_145952.up,
    down: migration_20260219_145952.down,
    name: '20260219_145952',
  },
  {
    up: migration_20260219_180812.up,
    down: migration_20260219_180812.down,
    name: '20260219_180812',
  },
  {
    up: migration_20260220_145540.up,
    down: migration_20260220_145540.down,
    name: '20260220_145540',
  },
  {
    up: migration_20260220_182834.up,
    down: migration_20260220_182834.down,
    name: '20260220_182834',
  },
  {
    up: migration_20260220_drop_case_studies_company_logo_fk.up,
    down: migration_20260220_drop_case_studies_company_logo_fk.down,
    name: '20260220_drop_case_studies_company_logo_fk',
  },
  {
    up: migration_20260220_fix_case_studies_company_logo_fk.up,
    down: migration_20260220_fix_case_studies_company_logo_fk.down,
    name: '20260220_fix_case_studies_company_logo_fk',
  },
  {
    up: migration_20260220_fix_case_studies_push_v2.up,
    down: migration_20260220_fix_case_studies_push_v2.down,
    name: '20260220_fix_case_studies_push_v2',
  },
  {
    up: migration_20260220_fix_schema_push_constraints.up,
    down: migration_20260220_fix_schema_push_constraints.down,
    name: '20260220_fix_schema_push_constraints',
  },
  {
    up: migration_20260225_forms_tenant_id.up,
    down: migration_20260225_forms_tenant_id.down,
    name: '20260225_forms_tenant_id',
  },
  {
    up: migration_20260226_users_stripe_customers_table.up,
    down: migration_20260226_users_stripe_customers_table.down,
    name: '20260226_users_stripe_customers_table',
  },
  {
    up: migration_20260227_111125.up,
    down: migration_20260227_111125.down,
    name: '20260227_111125',
  },
  {
    up: migration_20260227_subscriptions_connect_fields.up,
    down: migration_20260227_subscriptions_connect_fields.down,
    name: '20260227_subscriptions_connect_fields',
  },
  {
    up: migration_20260304_pages_blocks_bru_grappling.up,
    down: migration_20260304_pages_blocks_bru_grappling.down,
    name: '20260304_pages_blocks_bru_grappling',
  },
  {
    up: migration_20260305_footer_nav_items_icon.up,
    down: migration_20260305_footer_nav_items_icon.down,
    name: '20260305_footer_nav_items_icon',
  },
  {
    up: migration_20260305_footer_styling_padding.up,
    down: migration_20260305_footer_styling_padding.down,
    name: '20260305_footer_styling_padding',
  },
  {
    up: migration_20260318_tenants_apple_pay_domain_association.up,
    down: migration_20260318_tenants_apple_pay_domain_association.down,
    name: '20260318_tenants_apple_pay_domain_association',
  },
  {
    up: migration_20260319_131730_clHeroLoc_pages_block.up,
    down: migration_20260319_131730_clHeroLoc_pages_block.down,
    name: '20260319_131730_clHeroLoc_pages_block',
  },
  {
    up: migration_20260319_170000_heroWithLocation_allowed_block.up,
    down: migration_20260319_170000_heroWithLocation_allowed_block.down,
    name: '20260319_170000_heroWithLocation_allowed_block',
  },
  {
    up: migration_20260319_footer_nav_items_icon_location.up,
    down: migration_20260319_footer_nav_items_icon_location.down,
    name: '20260319_footer_nav_items_icon_location',
  },
  {
    up: migration_20260319_media_is_public.up,
    down: migration_20260319_media_is_public.down,
    name: '20260319_media_is_public',
  },
  {
    up: migration_20260319_media_tenant_id.up,
    down: migration_20260319_media_tenant_id.down,
    name: '20260319_media_tenant_id',
  },
  {
    up: migration_20260325_tenants_timezone.up,
    down: migration_20260325_tenants_timezone.down,
    name: '20260325_tenants_timezone',
  },
  {
    up: migration_20260326_form_submissions_tenant_id.up,
    down: migration_20260326_form_submissions_tenant_id.down,
    name: '20260326_form_submissions_tenant_id',
  },
  {
    up: migration_20260329_162234.up,
    down: migration_20260329_162234.down,
    name: '20260329_162234',
  },
  {
    up: migration_20260329_202734.up,
    down: migration_20260329_202734.down,
    name: '20260329_202734',
  },
  {
    up: migration_20260331_125424.up,
    down: migration_20260331_125424.down,
    name: '20260331_125424',
  },
  {
    up: migration_20260409000000_roles_and_booking_collection_tables.up,
    down: migration_20260409000000_roles_and_booking_collection_tables.down,
    name: '20260409000000_roles_and_booking_collection_tables',
  },
  {
    up: migration_20260409000001_roles_data_and_booking_table_renames.up,
    down: migration_20260409000001_roles_data_and_booking_table_renames.down,
    name: '20260409000001_roles_data_and_booking_table_renames',
  },
  {
    up: migration_20260409_144441.up,
    down: migration_20260409_144441.down,
    name: '20260409_144441',
  },
  {
    up: migration_20260409_152419.up,
    down: migration_20260409_152419.down,
    name: '20260409_152419',
  },
  {
    up: migration_20260409_posts_tenant_scoped.up,
    down: migration_20260409_posts_tenant_scoped.down,
    name: '20260409_posts_tenant_scoped',
  },
  {
    up: migration_20260410_add_two_column_layout_enum.up,
    down: migration_20260410_add_two_column_layout_enum.down,
    name: '20260410_add_two_column_layout_enum',
  },
  {
    up: migration_20260410_bookings_timeslot_id.up,
    down: migration_20260410_bookings_timeslot_id.down,
    name: '20260410_bookings_timeslot_id',
  },
  {
    up: migration_20260410_drop_posts_generate_slug.up,
    down: migration_20260410_drop_posts_generate_slug.down,
    name: '20260410_drop_posts_generate_slug',
  },
  {
    up: migration_20260410_ensure_class_pass_types_allow_multiple_column.up,
    down: migration_20260410_ensure_class_pass_types_allow_multiple_column.down,
    name: '20260410_ensure_class_pass_types_allow_multiple_column',
  },
  {
    up: migration_20260410_rename_dh_dashboard_to_two_column_layout.up,
    down: migration_20260410_rename_dh_dashboard_to_two_column_layout.down,
    name: '20260410_rename_dh_dashboard_to_two_column_layout',
  },
  {
    up: migration_20260410_timeslots_event_type_id.up,
    down: migration_20260410_timeslots_event_type_id.down,
    name: '20260410_timeslots_event_type_id',
  },
  {
    up: migration_20260410_timeslots_staff_member_id.up,
    down: migration_20260410_timeslots_staff_member_id.down,
    name: '20260410_timeslots_staff_member_id',
  },
  {
    up: migration_20260411_analytics_compound_indexes.up,
    down: migration_20260411_analytics_compound_indexes.down,
    name: '20260411_analytics_compound_indexes',
  },
  {
    up: migration_20260412_001754.up,
    down: migration_20260412_001754.down,
    name: '20260412_001754',
  },
  {
    up: migration_20260412_users_role_tenant_admin_to_admin.up,
    down: migration_20260412_users_role_tenant_admin_to_admin.down,
    name: '20260412_users_role_tenant_admin_to_admin',
  },
  {
    up: migration_20260413_110320.up,
    down: migration_20260413_110320.down,
    name: '20260413_110320',
  },
  {
    up: migration_20260413_drop_users_roles_merge_into_users_role.up,
    down: migration_20260413_drop_users_roles_merge_into_users_role.down,
    name: '20260413_drop_users_roles_merge_into_users_role',
  },
  {
    up: migration_20260414_155751_croi_lan_sauna_blocks.up,
    down: migration_20260414_155751_croi_lan_sauna_blocks.down,
    name: '20260414_155751_croi_lan_sauna_blocks',
  },
  {
    up: migration_20260414_ensure_pages_blocks_dh_live_schedule_tenant_id.up,
    down: migration_20260414_ensure_pages_blocks_dh_live_schedule_tenant_id.down,
    name: '20260414_ensure_pages_blocks_dh_live_schedule_tenant_id',
  },
  {
    up: migration_20260415_ensure_payload_jobs_task_slug_enum_values.up,
    down: migration_20260415_ensure_payload_jobs_task_slug_enum_values.down,
    name: '20260415_ensure_payload_jobs_task_slug_enum_values',
  },
  {
    up: migration_20260415_payload_locked_documents_rels_staff_members_id.up,
    down: migration_20260415_payload_locked_documents_rels_staff_members_id.down,
    name: '20260415_payload_locked_documents_rels_staff_members_id',
  },
  {
    up: migration_20260416_repair_timeslots_staff_event_locked_docs_rels.up,
    down: migration_20260416_repair_timeslots_staff_event_locked_docs_rels.down,
    name: '20260416_repair_timeslots_staff_event_locked_docs_rels',
  },
  {
    up: migration_20260417_ensure_timeslots_staff_event_type_columns.up,
    down: migration_20260417_ensure_timeslots_staff_event_type_columns.down,
    name: '20260417_ensure_timeslots_staff_event_type_columns',
  },
  {
    up: migration_20260418_rename_legacy_staff_hyphen_table.up,
    down: migration_20260418_rename_legacy_staff_hyphen_table.down,
    name: '20260418_rename_legacy_staff_hyphen_table',
  },
  {
    up: migration_20260420_repair_create_staff_members_table.up,
    down: migration_20260420_repair_create_staff_members_table.down,
    name: '20260420_repair_create_staff_members_table',
  },
  {
    up: migration_20260421_scheduler_time_slot_staff_member_column.up,
    down: migration_20260421_scheduler_time_slot_staff_member_column.down,
    name: '20260421_scheduler_time_slot_staff_member_column',
  },
  {
    up: migration_20260422_pages_require_auth.up,
    down: migration_20260422_pages_require_auth.down,
    name: '20260422_pages_require_auth',
  },
  {
    up: migration_20260423_class_pass_types_days_until_expiration.up,
    down: migration_20260423_class_pass_types_days_until_expiration.down,
    name: '20260423_class_pass_types_days_until_expiration',
  },
  {
    up: migration_20260424_cl_find_sanctuary_map_embed_url.up,
    down: migration_20260424_cl_find_sanctuary_map_embed_url.down,
    name: '20260424_cl_find_sanctuary_map_embed_url',
  },
  {
    up: migration_20260425_bookings_tenant_user_id_idx.up,
    down: migration_20260425_bookings_tenant_user_id_idx.down,
    name: '20260425_bookings_tenant_user_id_idx',
  },
  {
    up: migration_20260425_cl_sauna_benefits_background_image_id.up,
    down: migration_20260425_cl_sauna_benefits_background_image_id.down,
    name: '20260425_cl_sauna_benefits_background_image_id',
  },
  {
    up: migration_20260425_cl_sauna_benefits_tagline.up,
    down: migration_20260425_cl_sauna_benefits_tagline.down,
    name: '20260425_cl_sauna_benefits_tagline',
  },
  {
    up: migration_20260507_000001_max_bookings_per_timeslot.up,
    down: migration_20260507_000001_max_bookings_per_timeslot.down,
    name: '20260507_000001_max_bookings_per_timeslot',
  },
  {
    up: migration_20260507_000002_class_pass_types_max_bookings_default_null.up,
    down: migration_20260507_000002_class_pass_types_max_bookings_default_null.down,
    name: '20260507_000002_class_pass_types_max_bookings_default_null',
  },
  {
    up: migration_20260512_000001_discount_codes_skip_sync.up,
    down: migration_20260512_000001_discount_codes_skip_sync.down,
    name: '20260512_000001_discount_codes_skip_sync',
  },
  {
    up: migration_20260512_120001_locations_branch_collection.up,
    down: migration_20260512_120001_locations_branch_collection.down,
    name: '20260512_120001_locations_branch_collection',
  },
  {
    up: migration_20260513_000001_timeslots_branch_id.up,
    down: migration_20260513_000001_timeslots_branch_id.down,
    name: '20260513_000001_timeslots_branch_id',
  },
  {
    up: migration_20260522_drop_drop_ins_payment_methods.up,
    down: migration_20260522_drop_drop_ins_payment_methods.down,
    name: '20260522_drop_drop_ins_payment_methods',
  },
  {
    up: migration_20260523_000002_booking_checkout_holds.up,
    down: migration_20260523_000002_booking_checkout_holds.down,
    name: '20260523_000002_booking_checkout_holds',
  },
  {
    up: migration_20260523_000003_booking_checkout_holds_lock_rels.up,
    down: migration_20260523_000003_booking_checkout_holds_lock_rels.down,
    name: '20260523_000003_booking_checkout_holds_lock_rels',
  },
  {
    up: migration_20260523_tenants_booking_theme.up,
    down: migration_20260523_tenants_booking_theme.down,
    name: '20260523_tenants_booking_theme',
  },
  {
    up: migration_20260526_000001_class_pass_types_drop_slug.up,
    down: migration_20260526_000001_class_pass_types_drop_slug.down,
    name: '20260526_000001_class_pass_types_drop_slug',
  },
  {
    up: migration_20260527_000001_tenants_apex_domain.up,
    down: migration_20260527_000001_tenants_apex_domain.down,
    name: '20260527_000001_tenants_apex_domain',
  },
  {
    up: migration_20260602_180000_simple_about_block_tables.up,
    down: migration_20260602_180000_simple_about_block_tables.down,
    name: '20260602_180000_simple_about_block_tables',
  },
  {
    up: migration_20260608_tenants_checkout_legal.up,
    down: migration_20260608_tenants_checkout_legal.down,
    name: '20260608_tenants_checkout_legal',
  },
  {
    up: migration_20260610_repair_tenants_checkout_legal_documents.up,
    down: migration_20260610_repair_tenants_checkout_legal_documents.down,
    name: '20260610_repair_tenants_checkout_legal_documents',
  },
  {
    up: migration_20260612_phase7_users_locations_location_manager_role.up,
    down: migration_20260612_phase7_users_locations_location_manager_role.down,
    name: '20260612_phase7_users_locations_location_manager_role',
  },
  {
    up: migration_20260613_scheduler_branch_id.up,
    down: migration_20260613_scheduler_branch_id.down,
    name: '20260613_scheduler_branch_id',
  },
  {
    up: migration_20260614_schedule_block_default_location.up,
    down: migration_20260614_schedule_block_default_location.down,
    name: '20260614_schedule_block_default_location',
  },
  {
    up: migration_20260614_scheduler_multi_location.up,
    down: migration_20260614_scheduler_multi_location.down,
    name: '20260614_scheduler_multi_location',
  },
  {
    up: migration_20260615_140000_scheduler_generation_progress.up,
    down: migration_20260615_140000_scheduler_generation_progress.down,
    name: '20260615_140000_scheduler_generation_progress',
  },
  {
    up: migration_20260615_ensure_production_schema_repairs.up,
    down: migration_20260615_ensure_production_schema_repairs.down,
    name: '20260615_ensure_production_schema_repairs',
  },
  {
    up: migration_20260615_locations_default_for_schedule.up,
    down: migration_20260615_locations_default_for_schedule.down,
    name: '20260615_locations_default_for_schedule',
  },
  {
    up: migration_20260617_090000_booking_transactions_booking_id_fk_cascade.up,
    down: migration_20260617_090000_booking_transactions_booking_id_fk_cascade.down,
    name: '20260617_090000_booking_transactions_booking_id_fk_cascade',
  },
  {
    up: migration_20260617_102500_scheduler_title_default.up,
    down: migration_20260617_102500_scheduler_title_default.down,
    name: '20260617_102500_scheduler_title_default',
  },
  {
    up: migration_20260618_000001_plans_footer_text.up,
    down: migration_20260618_000001_plans_footer_text.down,
    name: '20260618_000001_plans_footer_text',
  },
  {
    up: migration_20260622_000001_class_passes_drop_price.up,
    down: migration_20260622_000001_class_passes_drop_price.down,
    name: '20260622_000001_class_passes_drop_price',
  },
  {
    up: migration_20260623_scheduler_last_generation_job_id.up,
    down: migration_20260623_scheduler_last_generation_job_id.down,
    name: '20260623_scheduler_last_generation_job_id',
  },
  {
    up: migration_20260624_000001_users_tenant_roles.up,
    down: migration_20260624_000001_users_tenant_roles.down,
    name: '20260624_000001_users_tenant_roles',
  },
  {
    up: migration_20260625_000001_create_users_tenants_roles.up,
    down: migration_20260625_000001_create_users_tenants_roles.down,
    name: '20260625_000001_create_users_tenants_roles',
  },
  {
    up: migration_20260709_000001_hw_hero_services_block.up,
    down: migration_20260709_000001_hw_hero_services_block.down,
    name: '20260709_000001_hw_hero_services_block',
  },
  {
    up: migration_20260709_000002_hw_hero_services_link_field.up,
    down: migration_20260709_000002_hw_hero_services_link_field.down,
    name: '20260709_000002_hw_hero_services_link_field',
  },
  {
    up: migration_20260709_000003_hero_sched_sanc_location_field.up,
    down: migration_20260709_000003_hero_sched_sanc_location_field.down,
    name: '20260709_000003_hero_sched_sanc_location_field',
  },
  {
    up: migration_20260709_000004_hero_sched_sanc_location_has_many.up,
    down: migration_20260709_000004_hero_sched_sanc_location_has_many.down,
    name: '20260709_000004_hero_sched_sanc_location_has_many',
  },
  {
    up: migration_20260709_000005_pages_rels_hero_sched_locations.up,
    down: migration_20260709_000005_pages_rels_hero_sched_locations.down,
    name: '20260709_000005_pages_rels_hero_sched_locations',
  },
  {
    up: migration_20260710_000001_schedule_blocks_booking_theme.up,
    down: migration_20260710_000001_schedule_blocks_booking_theme.down,
    name: '20260710_000001_schedule_blocks_booking_theme',
  },
  {
    up: migration_20260710_000002_schedule_block_location_has_many.up,
    down: migration_20260710_000002_schedule_block_location_has_many.down,
    name: '20260710_000002_schedule_block_location_has_many',
  },
  {
    up: migration_20260710_000003_drop_locations_default_for_schedule.up,
    down: migration_20260710_000003_drop_locations_default_for_schedule.down,
    name: '20260710_000003_drop_locations_default_for_schedule',
  },
  {
    up: migration_20260711_000001_event_types_post_booking_email.up,
    down: migration_20260711_000001_event_types_post_booking_email.down,
    name: '20260711_000001_event_types_post_booking_email',
  },
  {
    up: migration_20260711_000002_post_booking_email_deliveries.up,
    down: migration_20260711_000002_post_booking_email_deliveries.down,
    name: '20260711_000002_post_booking_email_deliveries',
  },
  {
    up: migration_20260711_000003_send_post_booking_email_job_enum.up,
    down: migration_20260711_000003_send_post_booking_email_job_enum.down,
    name: '20260711_000003_send_post_booking_email_job_enum',
  },
  {
    up: migration_20260711_000004_post_booking_email_cancel_support.up,
    down: migration_20260711_000004_post_booking_email_cancel_support.down,
    name: '20260711_000004_post_booking_email_cancel_support',
  },
  {
    up: migration_20260711_000005_post_booking_email_delivery_event_type_unique.up,
    down: migration_20260711_000005_post_booking_email_delivery_event_type_unique.down,
    name: '20260711_000005_post_booking_email_delivery_event_type_unique',
  },
  {
    up: migration_20260711_000006_event_types_post_booking_emails_array.up,
    down: migration_20260711_000006_event_types_post_booking_emails_array.down,
    name: '20260711_000006_event_types_post_booking_emails_array',
  },
  {
    up: migration_20260711_000007_post_booking_email_delivery_config_id.up,
    down: migration_20260711_000007_post_booking_email_delivery_config_id.down,
    name: '20260711_000007_post_booking_email_delivery_config_id',
  },
  {
    up: migration_20260714_113446.up,
    down: migration_20260714_113446.down,
    name: '20260714_113446',
  },
  {
    up: migration_20260718_000001_discount_codes_remainder_lineage.up,
    down: migration_20260718_000001_discount_codes_remainder_lineage.down,
    name: '20260718_000001_discount_codes_remainder_lineage',
  },
  {
    up: migration_20260718_000002_discount_codes_times_redeemed.up,
    down: migration_20260718_000002_discount_codes_times_redeemed.down,
    name: '20260718_000002_discount_codes_times_redeemed',
  },
  {
    up: migration_20260721_000001_marketing_hero_show_username_claim.up,
    down: migration_20260721_000001_marketing_hero_show_username_claim.down,
    name: '20260721_000001_marketing_hero_show_username_claim',
  },
  {
    up: migration_20260721_000002_hero_sched_display_heading.up,
    down: migration_20260721_000002_hero_sched_display_heading.down,
    name: '20260721_000002_hero_sched_display_heading',
  },
  {
    up: migration_20260721_000003_tenants_onboarding_site_viewed.up,
    down: migration_20260721_000003_tenants_onboarding_site_viewed.down,
    name: '20260721_000003_tenants_onboarding_site_viewed',
  },
  {
    up: migration_20260721_000004_users_onboarding_password_set.up,
    down: migration_20260721_000004_users_onboarding_password_set.down,
    name: '20260721_000004_users_onboarding_password_set',
  },
  {
    up: migration_20260721_000005_navbar_show_sign_in.up,
    down: migration_20260721_000005_navbar_show_sign_in.down,
    name: '20260721_000005_navbar_show_sign_in',
  },
  {
    up: migration_20260724_drop_posts_version_tenant_slug_unique.up,
    down: migration_20260724_drop_posts_version_tenant_slug_unique.down,
    name: '20260724_drop_posts_version_tenant_slug_unique',
  },
  {
    up: migration_20260726_125348.up,
    down: migration_20260726_125348.down,
    name: '20260726_125348',
  },
  {
    up: migration_20260726_140000_case_studies_richtext_descriptions.up,
    down: migration_20260726_140000_case_studies_richtext_descriptions.down,
    name: '20260726_140000_case_studies_richtext_descriptions',
  },
  {
    up: migration_20260728_000001_discount_codes_checkout_gift_credit.up,
    down: migration_20260728_000001_discount_codes_checkout_gift_credit.down,
    name: '20260728_000001_discount_codes_checkout_gift_credit',
  },
  {
    up: migration_20260728_000002_gift_voucher_checkout_block.up,
    down: migration_20260728_000002_gift_voucher_checkout_block.down,
    name: '20260728_000002_gift_voucher_checkout_block',
  },
  {
    up: migration_20260728_000003_platform_fees_gift_voucher_percent.up,
    down: migration_20260728_000003_platform_fees_gift_voucher_percent.down,
    name: '20260728_000003_platform_fees_gift_voucher_percent',
  },
  {
    up: migration_20260728_000004_timeslots_event_page_fields.up,
    down: migration_20260728_000004_timeslots_event_page_fields.down,
    name: '20260728_000004_timeslots_event_page_fields',
  },
  {
    up: migration_20260728_000005_pages_blocks_event.up,
    down: migration_20260728_000005_pages_blocks_event.down,
    name: '20260728_000005_pages_blocks_event',
  },
  {
    up: migration_20260728_000006_drop_timeslots_event_page_fields.up,
    down: migration_20260728_000006_drop_timeslots_event_page_fields.down,
    name: '20260728_000006_drop_timeslots_event_page_fields',
  },
  {
    up: migration_20260728_000007_event_block_marketing_fields.up,
    down: migration_20260728_000007_event_block_marketing_fields.down,
    name: '20260728_000007_event_block_marketing_fields',
  },
  {
    up: migration_20260728_000008_event_block_event_type_field.up,
    down: migration_20260728_000008_event_block_event_type_field.down,
    name: '20260728_000008_event_block_event_type_field',
  },
  {
    up: migration_20260729_000001_timeslots_admin_title.up,
    down: migration_20260729_000001_timeslots_admin_title.down,
    name: '20260729_000001_timeslots_admin_title',
  },
  {
    up: migration_20260729_000002_event_block_timeslot_date.up,
    down: migration_20260729_000002_event_block_timeslot_date.down,
    name: '20260729_000002_event_block_timeslot_date',
  },
  {
    up: migration_20260729_000003_courses_and_enrollments.up,
    down: migration_20260729_000003_courses_and_enrollments.down,
    name: '20260729_000003_courses_and_enrollments',
  },
  {
    up: migration_20260729_000004_course_emails_and_deliveries.up,
    down: migration_20260729_000004_course_emails_and_deliveries.down,
    name: '20260729_000004_course_emails_and_deliveries',
  },
  {
    up: migration_20260729_000005_platform_fees_course_percent.up,
    down: migration_20260729_000005_platform_fees_course_percent.down,
    name: '20260729_000005_platform_fees_course_percent',
  },
  {
    up: migration_20260729_000006_backfill_timeslots_admin_title.up,
    down: migration_20260729_000006_backfill_timeslots_admin_title.down,
    name: '20260729_000006_backfill_timeslots_admin_title',
  },
  {
    up: migration_20260729_000007_checkout_hold_session_released.up,
    down: migration_20260729_000007_checkout_hold_session_released.down,
    name: '20260729_000007_checkout_hold_session_released',
  },
  {
    up: migration_20260730_000001_courses_access_window_mode.up,
    down: migration_20260730_000001_courses_access_window_mode.down,
    name: '20260730_000001_courses_access_window_mode',
  },
  {
    up: migration_20260730_000002_courses_cover_image.up,
    down: migration_20260730_000002_courses_cover_image.down,
    name: '20260730_000002_courses_cover_image',
  },
  {
    up: migration_20260730_000003_courses_about_richtext.up,
    down: migration_20260730_000003_courses_about_richtext.down,
    name: '20260730_000003_courses_about_richtext',
  },
  {
    up: migration_20260730_000004_emergency_contacts.up,
    down: migration_20260730_000004_emergency_contacts.down,
    name: '20260730_000004_emergency_contacts',
  },
  {
    up: migration_20260730_000005_emergency_contact_form_block.up,
    down: migration_20260730_000005_emergency_contact_form_block.down,
    name: '20260730_000005_emergency_contact_form_block',
  },
  {
    up: migration_20260731_000001_link_button_colors.up,
    down: migration_20260731_000001_link_button_colors.down,
    name: '20260731_000001_link_button_colors',
  },
  {
    up: migration_20260731_000002_drop_in_once_per_user.up,
    down: migration_20260731_000002_drop_in_once_per_user.down,
    name: '20260731_000002_drop_in_once_per_user',
  },
  {
    up: migration_20260806_000001_tenants_email_domain_verification.up,
    down: migration_20260806_000001_tenants_email_domain_verification.down,
    name: '20260806_000001_tenants_email_domain_verification',
  },
  {
    up: migration_20260808_000001_staff_members_to_users.up,
    down: migration_20260808_000001_staff_members_to_users.down,
    name: '20260808_000001_staff_members_to_users',
  },
  {
    up: migration_20260808_000002_pages_rels_tenant_scoped_schedule_tenants.up,
    down: migration_20260808_000002_pages_rels_tenant_scoped_schedule_tenants.down,
    name: '20260808_000002_pages_rels_tenant_scoped_schedule_tenants',
  },
  {
    up: migration_20260811_000001_tenants_refund_policy.up,
    down: migration_20260811_000001_tenants_refund_policy.down,
    name: '20260811_000001_tenants_refund_policy',
  },
  {
    up: migration_20260812_000001_courses_footer_richtext.up,
    down: migration_20260812_000001_courses_footer_richtext.down,
    name: '20260812_000001_courses_footer_richtext',
  },
  {
    up: migration_20260901_000001_bookings_course_enrollment_payment_method.up,
    down: migration_20260901_000001_bookings_course_enrollment_payment_method.down,
    name: '20260901_000001_bookings_course_enrollment_payment_method',
  },
  {
    up: migration_20260901_000002_course_enrollment_booking_transactions.up,
    down: migration_20260901_000002_course_enrollment_booking_transactions.down,
    name: '20260901_000002_course_enrollment_booking_transactions',
  },
  {
    up: migration_20260916_000001_booking_transactions_amount_cents.up,
    down: migration_20260916_000001_booking_transactions_amount_cents.down,
    name: '20260916_000001_booking_transactions_amount_cents',
  },
  {
    up: migration_20260928_000001_kyuzo_hero_block.up,
    down: migration_20260928_000001_kyuzo_hero_block.down,
    name: '20260928_000001_kyuzo_hero_block',
  },
  {
    up: migration_20260928_000002_enable_kyuzo_hero_for_darkhorse.up,
    down: migration_20260928_000002_enable_kyuzo_hero_for_darkhorse.down,
    name: '20260928_000002_enable_kyuzo_hero_for_darkhorse',
  },
  {
    up: migration_20260928_000003_kyuzo_hero_customization.up,
    down: migration_20260928_000003_kyuzo_hero_customization.down,
    name: '20260928_000003_kyuzo_hero_customization',
  },
  {
    up: migration_20260928_000004_fix_kyuzo_hero_color_columns.up,
    down: migration_20260928_000004_fix_kyuzo_hero_color_columns.down,
    name: '20260928_000004_fix_kyuzo_hero_color_columns',
  },
  {
    up: migration_20260928_000005_kyuzo_hero_ctas_array.up,
    down: migration_20260928_000005_kyuzo_hero_ctas_array.down,
    name: '20260928_000005_kyuzo_hero_ctas_array',
  },
  {
    up: migration_20261008_000001_tenants_alias_hosts.up,
    down: migration_20261008_000001_tenants_alias_hosts.down,
    name: '20261008_000001_tenants_alias_hosts',
  },
  {
    up: migration_20261013_000001_migrate_tenant_public_hosts.up,
    down: migration_20261013_000001_migrate_tenant_public_hosts.down,
    name: '20261013_000001_migrate_tenant_public_hosts',
  },
  {
    up: migration_20261016_000001_tenants_hostname_list.up,
    down: migration_20261016_000001_tenants_hostname_list.down,
    name: '20261016_000001_tenants_hostname_list',
  },
  {
    up: migration_20261016_000002_migrate_hostname_list.up,
    down: migration_20261016_000002_migrate_hostname_list.down,
    name: '20261016_000002_migrate_hostname_list',
  },
  {
    up: migration_20261017_000001_drop_legacy_declaration_fields.up,
    down: migration_20261017_000001_drop_legacy_declaration_fields.down,
    name: '20261017_000001_drop_legacy_declaration_fields',
  },
  {
    up: migration_20261020_000001_booking_transactions_branch_id.up,
    down: migration_20261020_000001_booking_transactions_branch_id.down,
    name: '20261020_000001_booking_transactions_branch_id',
  },
  {
    up: migration_20261020_000002_branch_ledger_columns.up,
    down: migration_20261020_000002_branch_ledger_columns.down,
    name: '20261020_000002_branch_ledger_columns',
  },
  {
    up: migration_20261022_000001_product_allowed_event_types.up,
    down: migration_20261022_000001_product_allowed_event_types.down,
    name: '20261022_000001_product_allowed_event_types',
  },
  {
    up: migration_20261023_000001_event_type_override_max_bookings.up,
    down: migration_20261023_000001_event_type_override_max_bookings.down,
    name: '20261023_000001_event_type_override_max_bookings',
  },
  {
    up: migration_20261023_000002_event_type_override_session_interval.up,
    down: migration_20261023_000002_event_type_override_session_interval.down,
    name: '20261023_000002_event_type_override_session_interval',
  },
  {
    up: migration_20261023_000003_drop_event_type_allowed_courses.up,
    down: migration_20261023_000003_drop_event_type_allowed_courses.down,
    name: '20261023_000003_drop_event_type_allowed_courses',
  },
  {
    up: migration_20261023_000004_event_type_override_pools.up,
    down: migration_20261023_000004_event_type_override_pools.down,
    name: '20261023_000004_event_type_override_pools',
  },
  {
    up: migration_20261124_000001_class_pass_checkout_block.up,
    down: migration_20261124_000001_class_pass_checkout_block.down,
    name: '20261124_000001_class_pass_checkout_block',
  },
  {
    up: migration_20261125_000001_subscription_checkout_block.up,
    down: migration_20261125_000001_subscription_checkout_block.down,
    name: '20261125_000001_subscription_checkout_block',
  },
  {
    up: migration_20261214_000001_password_reset_requested_at.up,
    down: migration_20261214_000001_password_reset_requested_at.down,
    name: '20261214_000001_password_reset_requested_at',
  },
  {
    up: migration_20261215_000001_ffn_blocks.up,
    down: migration_20261215_000001_ffn_blocks.down,
    name: '20261215_000001_ffn_blocks',
  },
  {
    up: migration_20261215_000002_dh_pricing_popular.up,
    down: migration_20261215_000002_dh_pricing_popular.down,
    name: '20261215_000002_dh_pricing_popular',
  },
  {
    up: migration_20261216_000001_ffn_hero_background_video.up,
    down: migration_20261216_000001_ffn_hero_background_video.down,
    name: '20261216_000001_ffn_hero_background_video',
  },
  {
    up: migration_20261217_000001_media_object_key.up,
    down: migration_20261217_000001_media_object_key.down,
    name: '20261217_000001_media_object_key',
  },
  {
    up: migration_20261220_000001_tenant_mcp_oauth.up,
    down: migration_20261220_000001_tenant_mcp_oauth.down,
    name: '20261220_000001_tenant_mcp_oauth',
  },
  {
    up: migration_20261220_000002_mcp_oauth_resource_scopes.up,
    down: migration_20261220_000002_mcp_oauth_resource_scopes.down,
    name: '20261220_000002_mcp_oauth_resource_scopes',
  },
]
