<?php
/**
 * Plugin Name: Members only (AI Connect end to end test)
 * Description: Stands in for a membership plugin such as MemberPress or Paid Memberships Pro. A visitor who is not signed in reads "Members only." in place of the content and excerpt of a post tagged members, through the filters those plugins use.
 *
 * @package AIConnect
 */

defined( 'ABSPATH' ) || exit;

/**
 * Hides the text of a post tagged members, read from the loop's current post as membership plugins read it.
 *
 * @param string $text The content or excerpt.
 */
function aiconnect_e2e_members_only( string $text ): string {
	return ! is_user_logged_in() && has_tag( 'members' ) ? 'Members only.' : $text;
}

add_filter( 'the_content', 'aiconnect_e2e_members_only' );
add_filter( 'get_the_excerpt', 'aiconnect_e2e_members_only' );
