<?php
/**
 * MBA-CET Hackathon 2027: the landing page (/mba-cet-hackathon/), college QR links and registration.
 *
 * Each partner college's QR opens deeducare.com/?college=HK-CODE (or the page itself with ?college=);
 * the visitor is sent to the hackathon page with that college filled in. Colleges are added in the
 * portal (Admin → CET Hackathon) and read from it here. Registrations are saved in the portal.
 *
 * @package deeducare
 */

defined( 'ABSPATH' ) || exit;

const DE_HK_SLUG = 'mba-cet-hackathon';

function de_hk_url( $college = '' ) {
	$url = de_page_url( DE_HK_SLUG );
	return $college ? add_query_arg( 'college', rawurlencode( $college ), $url ) : $url;
}

function de_hk_is_page() {
	return is_page( DE_HK_SLUG );
}

/** A college code from the URL, e.g. HK-BNN, or ''. */
function de_hk_code_from_url() {
	$code = strtoupper( sanitize_text_field( wp_unslash( $_GET['college'] ?? '' ) ) );
	return preg_match( '/^HK-[A-Z0-9]{2,12}$/', $code ) ? $code : '';
}

/** Partner colleges and the open level, from the portal. Kept 5 minutes; the last good copy is used if the portal is slow. */
function de_hk_data() {
	$cached = get_transient( 'de_hk_data' );
	if ( is_array( $cached ) ) {
		return $cached;
	}
	$res  = wp_remote_get( de_portal( 'api/public/hackathon' ), array( 'timeout' => 5 ) );
	$body = is_wp_error( $res ) ? null : json_decode( wp_remote_retrieve_body( $res ), true );
	if ( ! empty( $body['ok'] ) ) {
		$data = array( 'level' => (int) $body['level'], 'colleges' => array_values( (array) $body['colleges'] ) );
		set_transient( 'de_hk_data', $data, 5 * MINUTE_IN_SECONDS );
		update_option( 'de_hk_data_last', $data, false );
		return $data;
	}
	return get_option( 'de_hk_data_last', array( 'level' => 1, 'colleges' => array() ) );
}

/** A college QR pointing at any page (the kit uses deeducare.com/?college=CODE) lands on the hackathon page. */
add_action( 'template_redirect', function () {
	$code = de_hk_code_from_url();
	if ( $code && ! de_hk_is_page() && ! is_admin() ) {
		$args = array( 'college' => $code );
		foreach ( array( 'utm_source', 'utm_medium', 'utm_campaign' ) as $k ) {
			if ( isset( $_GET[ $k ] ) ) {
				$args[ $k ] = sanitize_text_field( wp_unslash( $_GET[ $k ] ) );
			}
		}
		wp_safe_redirect( add_query_arg( $args, de_hk_url() ), 302 );
		exit;
	}
}, 1 );

/** Sends a registration to the portal. Returns the portal's reply: ok, next (where to send the student), or error. */
function de_hk_send( $body ) {
	$headers = array( 'Content-Type' => 'application/json' );
	if ( de_setting( 'lead_key' ) ) {
		$headers['x-lead-key'] = de_setting( 'lead_key' );
	}
	$res = wp_remote_post( de_portal( 'api/public/hackathon' ), array( 'timeout' => 12, 'headers' => $headers, 'body' => wp_json_encode( $body ) ) );
	if ( is_wp_error( $res ) ) {
		return array( 'ok' => false, 'error' => 'We could not reach the server. Please try again in a minute.', 'status' => 502 );
	}
	$out = json_decode( wp_remote_retrieve_body( $res ), true );
	$out = is_array( $out ) ? $out : array( 'ok' => false, 'error' => 'Please try again.' );
	$out['status'] = (int) wp_remote_retrieve_response_code( $res ) ?: 500;
	// Only ever send the student on to the portal.
	if ( ! empty( $out['next'] ) && 0 !== strpos( $out['next'], untrailingslashit( de_portal() ) . '/' ) ) {
		$out['next'] = de_portal( 'hackathon' );
	}
	return $out;
}

/** Registration from the page's script (JSON). */
add_action( 'rest_api_init', function () {
	register_rest_route( 'deeducare/v1', '/hackathon', array(
		'methods'             => 'POST',
		'permission_callback' => '__return_true',
		'callback'            => function ( WP_REST_Request $req ) {
			$in = (array) $req->get_json_params();
			if ( ! empty( $in['website'] ) ) { // Honeypot.
				return array( 'ok' => true, 'college' => '', 'next' => '' );
			}
			$keys = array( 'name', 'phone', 'email', 'college_code', 'college_name', 'degree', 'year', 'cet27', 'other_exams', 'consent', 'source', 'ref' );
			$out  = de_hk_send( array_intersect_key( $in, array_flip( $keys ) ) );
			$code = $out['status'];
			unset( $out['status'] );
			return new WP_REST_Response( $out, $code );
		},
	) );
} );

/**
 * The same form posted without the page script (blocked or delayed by an optimiser): field names start with hk_
 * because WordPress reserves "name", "year" and similar in addresses. Success goes straight to the portal.
 */
function de_hk_handle_post() {
	$f = wp_unslash( $_POST ); // phpcs:ignore WordPress.Security.NonceVerification -- public sign-up form, honeypot below
	if ( ! empty( $f['website'] ) ) {
		wp_safe_redirect( de_hk_url() );
		exit;
	}
	$t    = function ( $k ) use ( $f ) { return isset( $f[ $k ] ) && is_string( $f[ $k ] ) ? sanitize_text_field( $f[ $k ] ) : ''; };
	$code = strtoupper( $t( 'hk_college_code' ) );
	$body = array(
		'name'         => $t( 'hk_name' ),
		'phone'        => $t( 'hk_phone' ),
		'email'        => $t( 'hk_email' ),
		'college_code' => preg_match( '/^HK-[A-Z0-9]{2,12}$/', $code ) ? $code : '',
		'college_name' => $t( 'hk_college_other' ) ?: $t( 'hk_college_text' ),
		'degree'       => $t( 'hk_degree' ),
		'year'         => $t( 'hk_year' ),
		'cet27'        => $t( 'hk_cet27' ) ?: 'Yes',
		'other_exams'  => array_values( array_map( 'sanitize_text_field', array_filter( (array) ( $f['hk_exams'] ?? array() ), 'is_string' ) ) ),
		'consent'      => ! empty( $f['hk_consent'] ),
		'source'       => $t( 'hk_src' ) ?: ( $code ? 'qr' : 'website' ),
		'ref'          => $t( 'hk_ref' ),
	);
	$out = de_hk_send( $body );
	if ( ! empty( $out['ok'] ) && ! empty( $out['next'] ) ) {
		wp_redirect( $out['next'] ); // phpcs:ignore WordPress.Security.SafeRedirect -- checked to be the portal in de_hk_send()
		exit;
	}
	$back = add_query_arg( array_filter( array( 'college' => $body['college_code'], 'hk_error' => $out['error'] ?? 'Please try again.' ) ), de_hk_url() );
	wp_safe_redirect( $back . '#register' );
	exit;
}
add_action( 'admin_post_nopriv_de_hk_register', 'de_hk_handle_post' );
add_action( 'admin_post_de_hk_register', 'de_hk_handle_post' );

/** The page script, only on the hackathon page. */
add_action( 'wp_enqueue_scripts', function () {
	if ( de_hk_is_page() ) {
		wp_enqueue_script( 'deeducare-hackathon', DE_THEME_URI . '/assets/js/hackathon.js', array(), DE_THEME_VERSION, array( 'in_footer' => true ) );
	}
} );

/* ------------------------------------------------------------------ SEO */

function de_hk_meta() {
	return array(
		'MBA-CET Hackathon 2027: Free CET Mocks & Prizes | DE Educare',
		'Free 3-level MBA-CET Hackathon for graduation students: 4 full MAH-CET pattern mocks, free mentorship, test series, workshops and scholarships. Register free.',
	);
}

add_filter( 'pre_get_document_title', function ( $title ) {
	return de_hk_is_page() && ! de_seo_plugin_active() ? de_hk_meta()[0] : $title;
}, 20 );

add_action( 'wp_head', function () {
	if ( ! de_hk_is_page() ) {
		return;
	}
	list( $title, $desc ) = de_hk_meta();
	$url = de_hk_url();
	if ( ! de_seo_plugin_active() ) {
		printf( '<meta name="description" content="%s">' . "\n", esc_attr( $desc ) );
		printf( '<link rel="canonical" href="%s">' . "\n", esc_url( $url ) );
		printf( '<meta property="og:title" content="%s">' . "\n", esc_attr( $title ) );
		printf( '<meta property="og:description" content="%s">' . "\n", esc_attr( $desc ) );
		echo '<meta property="og:type" content="website"><meta property="og:site_name" content="DE Educare">' . "\n";
		printf( '<meta property="og:url" content="%s">' . "\n", esc_url( $url ) );
		printf( '<meta property="og:image" content="%s">' . "\n", esc_url( de_asset_img( 'hackathon/hackathon-share.jpg' ) ) );
		echo '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' . "\n";
		echo '<meta name="twitter:card" content="summary_large_image">' . "\n";
	}
	$event = array(
		'@context'            => 'https://schema.org',
		'@type'               => 'Event',
		'name'                => 'DE Educare MBA-CET Hackathon 2027',
		'description'         => $desc,
		'startDate'           => '2027-01-05',
		'endDate'             => '2027-02-28',
		'eventAttendanceMode' => 'https://schema.org/OnlineEventAttendanceMode',
		'eventStatus'         => 'https://schema.org/EventScheduled',
		'location'            => array( '@type' => 'VirtualLocation', 'url' => $url ),
		'image'               => de_asset_img( 'hackathon/hackathon-share.jpg' ),
		'isAccessibleForFree' => true,
		'offers'              => array( '@type' => 'Offer', 'price' => '0', 'priceCurrency' => 'INR', 'availability' => 'https://schema.org/InStock', 'url' => $url ),
		'organizer'           => array( '@type' => 'Organization', 'name' => 'DE Educare', 'url' => home_url( '/' ) ),
	);
	echo '<script type="application/ld+json">' . wp_json_encode( $event, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ) . '</script>' . "\n";
}, 6 );

/* ------------------------------------------------------------------ Page */

function de_hk_faqs() {
	return array(
		array( 'Is the hackathon really free?', 'Yes. There is no fee for students or colleges at any level. You only need a free DE Educare login with your mobile number to take the mocks.' ),
		array( 'Who can take part?', 'Graduation students (final year or passed out) preparing for MAH-MBA-CET 2027. Your college does not need to be a partner college: pick Others and type its name.' ),
		array( 'What is the mock pattern?', 'Every hackathon test is a full MAH-MBA-CET pattern mock: 150 questions in 120 minutes, with Logical Reasoning 60, Quantitative Aptitude 40, Verbal Ability and Reading Comprehension 40, and Abstract Reasoning 10.' ),
		array( 'Can I join after the college round?', 'Yes. Students who register later can join from the mega mock (Level 2) or the all-India mocks (Level 3). Everyone who registers moves on to the next level.' ),
		array( 'Where do I take the mocks?', 'Online on deeducare.com, on a laptop or phone. Log in 10 minutes early with your registered mobile number. No lab or travel is needed.' ),
		array( 'How does the scholarship work?', 'De Educare covers the MBA education cost for a limited number of students who convert a top-3 college through MBA-CET. Terms apply and will be shared with eligible students.' ),
		array( 'When are the CET attempts?', 'MAH-MBA-CET 2027 Attempt 1 is expected around 28–30 January 2027. The dates will be updated once the State CET Cell announces the schedule.' ),
		array( 'How can my college partner with you?', 'Call or WhatsApp 8830165057 or 8010908984. Your college gets its own QR code and a report after each round, at no cost.' ),
	);
}

function de_page_hackathon() {
	return deb_live( 'hackathon' )
		. deb_group(
			deb_eyebrow( 'FAQS' ) . deb_heading( 'MBA-CET Hackathon: common questions', 2, 'de-h2' ) . deb_faqs( de_hk_faqs() ),
			'de-wrap de-stack-14 de-narrow-left de-hk-faq',
			'section',
			'faq'
		);
}

/* ------------------------------------------------------------------ Promotion across the site */

/** Promote the hackathon until the all-India rounds are over. */
function de_hk_promo_on() {
	return time() < strtotime( '2027-03-01T00:00:00+05:30' ) && ! is_admin() && ! de_hk_is_page();
}

/** A slim band under the header on every page (below the CET27 banner while that offer runs). */
add_filter( 'render_block_core/template-part', function ( $html, $block ) {
	if ( ( $block['attrs']['slug'] ?? '' ) !== 'header' || ! de_hk_promo_on() ) {
		return $html;
	}
	$band = '<a class="de-hk-top" href="' . esc_url( de_hk_url() ) . '">'
		. '<span class="de-hk-top__tag">FREE</span>'
		. '<span class="de-hk-top__t"><b>MBA-CET Hackathon 2027</b><span class="de-hk-top__d"> · 3 levels · 4 full CET mocks · mentorship, free test series &amp; scholarships</span></span>'
		. '<span class="de-hk-top__go">Register free →</span></a>';
	return $html . $band;
}, 20, 2 );

/** Floating card (bottom left, above the WhatsApp pill; above the action bar on phones). Hidden for 2 days once closed. */
add_action( 'wp_footer', function () {
	if ( ! de_hk_promo_on() ) {
		return;
	}
	?>
	<div class="de-hk-float" data-hk-float hidden>
		<a class="de-hk-float__a" href="<?php echo esc_url( de_hk_url() ); ?>">
			<span class="de-hk-float__i" aria-hidden="true">🏆</span>
			<span class="de-hk-float__t"><b>Free MBA-CET Hackathon</b><span>4 CET mocks · prizes · scholarships*</span></span>
			<span class="de-hk-float__go">Join</span>
		</a>
		<button type="button" class="de-hk-float__x" aria-label="<?php esc_attr_e( 'Close', 'deeducare' ); ?>" data-hk-float-x>×</button>
	</div>
	<script>
	(function () {
		var el = document.querySelector('[data-hk-float]'), key = 'de_hk_float_closed';
		try { var t = +localStorage.getItem(key); if (t && Date.now() - t < 2 * 864e5) return; } catch (e) {}
		setTimeout(function () { el.hidden = false; }, 2500);
		el.querySelector('[data-hk-float-x]').addEventListener('click', function () { el.hidden = true; try { localStorage.setItem(key, String(Date.now())); } catch (e) {} });
	})();
	</script>
	<?php
}, 30 );
