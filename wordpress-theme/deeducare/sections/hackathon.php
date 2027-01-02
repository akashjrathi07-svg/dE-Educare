<?php
/**
 * MBA-CET Hackathon 2027 page: hero, the three levels, prizes, mock pattern, timeline, for colleges,
 * and the registration form. College QR links (?college=HK-CODE) fill in and lock the college.
 *
 * @package deeducare
 */

defined( 'ABSPATH' ) || exit;

$hk       = de_hk_data();
$colleges = $hk['colleges'];
$level    = max( 1, min( 3, (int) $hk['level'] ) );
$code     = de_hk_code_from_url();
$from_qr  = null;
foreach ( $colleges as $c ) {
	if ( $c['code'] === $code ) {
		$from_qr = $c;
	}
}
$img = de_asset_img( 'hackathon/' );
$hk_error = isset( $_GET['hk_error'] ) ? sanitize_text_field( wp_unslash( $_GET['hk_error'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
$wa  = 'https://wa.me/918830165057?text=' . rawurlencode( 'Hi De Educare, I want to know more about the MBA-CET Hackathon 2027.' );

$levels = array(
	array(
		'n'     => 1,
		'name'  => 'Open Mock + College Round',
		'when'  => 'Sunday 17 January 2027 (tentative, subject to change) · time confirmed on WhatsApp',
		'mocks' => '1 full CET mock',
		'items' => array( 'Open to every aspirant, from any college, with a full analysis report', 'Your college batch can get its own round too; every Round 1 entry moves on to the mega and all-India levels' ),
		'prize' => 'Round 1 and college toppers: free CET mentorship from De Educare',
	),
	array(
		'n'     => 2,
		'name'  => 'Mega level',
		'when'  => 'Before CET Attempt 1',
		'mocks' => '1 mega mock',
		'items' => array( 'One mega mock for everyone who registered', 'All participants: MBA-CET test series and study material free' ),
		'prize' => 'Top candidate: free workshops to raise the Attempt 1 score',
	),
	array(
		'n'     => 3,
		'name'  => 'All-India level',
		'when'  => 'Two Sundays after CET Attempt 1',
		'mocks' => '2 all-India mocks',
		'items' => array( 'Two mocks to prepare for Attempt 2', 'All participants: MBA-CET test series and study material free' ),
		'prize' => 'Top candidates: personalised workshops and lectures for Attempt 2',
	),
);

$perks = array(
	array( 'mentor', 'Free CET mentorship', 'For the Round 1 and college-round toppers.' ),
	array( 'spark', 'Score-boost workshops', 'For the mega-level topper, before Attempt 1.' ),
	array( 'target', 'Personalised lectures', 'For all-India toppers, before Attempt 2.' ),
	array( 'books', 'Free test series & material', 'The MBA-CET test series and study material for every Level 2 and 3 participant.' ),
	array( 'chart', 'Analysis after every mock', 'Section-wise scores, accuracy and where to improve.' ),
	array( 'cap', 'MBA scholarship*', 'De Educare covers the MBA education cost for students who convert a top-3 college through CET.' ),
);

$icons = array(
	'mentor' => '<path d="M12 3 2 8l10 5 8-4v6M6 10.5V15c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5"/>',
	'spark'  => '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
	'target' => '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
	'books'  => '<path d="M4 4h5v16H4zM10 4h5v16h-5zM16 5l4 1-3 14-4-1"/>',
	'chart'  => '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
	'cap'    => '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',
);
$icon = function ( $k ) use ( $icons ) {
	return '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $icons[ $k ] . '</svg>';
};

$pattern = array( array( 'Logical Reasoning', 60 ), array( 'Quantitative Aptitude', 40 ), array( 'Verbal Ability & RC', 40 ), array( 'Abstract Reasoning', 10 ) );
?>
<div class="de-hk">
	<section class="de-hk-hero">
		<div class="de-wrap de-hk-hero__in">
			<div class="de-hk-hero__copy">
				<?php if ( $from_qr ) : ?>
					<p class="de-hk-welcome">🎓 Welcome, students of <strong><?php echo esc_html( $from_qr['name'] ); ?></strong></p>
				<?php endif; ?>
				<p class="de-hk-eyebrow">DE EDUCARE · FREE FOR ALL STUDENTS</p>
				<h1 class="de-hk-hero__h">MBA-CET <span>Hackathon 2027</span></h1>
				<p class="de-hk-hero__lead">A free, three-level contest for graduation students preparing for MAH-MBA-CET 2027. Four full CET-pattern mocks, online, with mentorship, a free test series, workshops and scholarships to win.</p>
				<div class="de-row">
					<a class="de-btn de-btn--amber de-btn--lg" href="#register">Register free</a>
					<a class="de-btn de-btn--lg de-hk-btn-line" href="#levels">See the 3 levels</a>
				</div>
				<ul class="de-hk-facts">
					<li><b>₹0</b><span>No fee, ever</span></li>
					<li><b>4</b><span>Full CET mocks</span></li>
					<li><b>150 Qs</b><span>in 120 minutes</span></li>
					<li><b>Online</b><span>Phone or laptop</span></li>
				</ul>
			</div>
			<img class="de-hk-hero__img" src="<?php echo esc_url( $img . 'hackathon-hero.webp' ); ?>" width="960" height="900" alt="Three levels of the MBA-CET Hackathon: college, mega mock and all-India, with a trophy" fetchpriority="high">
		</div>
	</section>

	<section class="de-wrap de-hk-sec de-anchor" id="levels">
		<p class="de-eyebrow de-eyebrow--blue">HOW IT WORKS</p>
		<h2 class="de-h2">Three levels. Four mocks. Everyone moves up.</h2>
		<p class="de-hk-sub">Take Round 1 (open mock or your college round), then the mega mock before CET Attempt 1, then two all-India mocks before Attempt 2. Missed Round 1? You can still join at Level 2 or 3.</p>
		<ol class="de-hk-levels">
			<?php foreach ( $levels as $l ) : ?>
				<li class="de-hk-level de-hk-level--<?php echo (int) $l['n']; ?><?php echo $l['n'] === $level ? ' is-open' : ''; ?>">
					<div class="de-hk-level__top">
						<span class="de-hk-level__n">Level <?php echo (int) $l['n']; ?></span>
						<?php if ( $l['n'] === $level ) : ?><span class="de-hk-tag">Registrations open</span><?php endif; ?>
					</div>
					<h3 class="de-hk-level__h"><?php echo esc_html( $l['name'] ); ?></h3>
					<p class="de-hk-level__when"><?php echo esc_html( $l['when'] ); ?></p>
					<p class="de-hk-level__mocks"><?php echo esc_html( $l['mocks'] ); ?></p>
					<ul class="de-hk-level__list">
						<?php foreach ( $l['items'] as $it ) : ?><li><?php echo esc_html( $it ); ?></li><?php endforeach; ?>
					</ul>
					<p class="de-hk-level__prize">🏆 <?php echo esc_html( $l['prize'] ); ?></p>
				</li>
			<?php endforeach; ?>
		</ol>
	</section>

	<section class="de-hk-band de-anchor" id="prizes">
		<div class="de-wrap de-hk-sec">
			<p class="de-eyebrow de-eyebrow--amber">PRIZES & PERKS</p>
			<h2 class="de-h2 de-hk-band__h">Something to win at every level</h2>
			<div class="de-hk-perks">
				<?php foreach ( $perks as $p ) : ?>
					<div class="de-hk-perk">
						<span class="de-hk-perk__i"><?php echo $icon( $p[0] ); // phpcs:ignore WordPress.Security.EscapeOutput -- fixed SVG ?></span>
						<b><?php echo esc_html( $p[1] ); ?></b>
						<span><?php echo esc_html( $p[2] ); ?></span>
					</div>
				<?php endforeach; ?>
			</div>
			<p class="de-hk-fine">*Scholarships: limited number of students, terms apply.</p>
		</div>
	</section>

	<section class="de-wrap de-hk-sec de-hk-two">
		<div class="de-hk-card">
			<p class="de-eyebrow de-eyebrow--blue">MOCK PATTERN</p>
			<h2 class="de-h3">Every test is a full MAH-MBA-CET mock</h2>
			<p class="de-hk-sub">150 questions · 120 minutes · one timer for the whole paper</p>
			<div class="de-hk-bar" aria-hidden="true">
				<?php foreach ( $pattern as $i => $p ) : ?><span class="de-hk-bar__s de-hk-bar__s--<?php echo (int) $i; ?>" style="flex:<?php echo (int) $p[1]; ?>"></span><?php endforeach; ?>
			</div>
			<ul class="de-hk-pattern">
				<?php foreach ( $pattern as $i => $p ) : ?>
					<li><i class="de-hk-bar__s--<?php echo (int) $i; ?>"></i><?php echo esc_html( $p[0] ); ?><b><?php echo (int) $p[1]; ?></b></li>
				<?php endforeach; ?>
			</ul>
		</div>
		<div class="de-hk-card">
			<p class="de-eyebrow de-eyebrow--blue">TIMELINE</p>
			<h2 class="de-h3">Key dates</h2>
			<ol class="de-hk-time">
				<li><b>Now – mid January 2027</b><span>Colleges sign up; each gets its own registration QR</span></li>
				<li><b>Sunday 17 January <em>(tentative, subject to change)</em></b><span>Level 1: open mock + college rounds</span></li>
				<li><b>Before Attempt 1</b><span>Level 2: mega mock and workshops for the topper</span></li>
				<li><b>28–30 January 2027 <em>(expected)</em></b><span>MAH-MBA-CET Attempt 1</span></li>
				<li><b>Two Sundays after Attempt 1</b><span>Level 3: all-India mocks, then Attempt 2 support</span></li>
			</ol>
			<p class="de-hk-fine">Attempt 1 dates are an estimate and will be updated once the State CET Cell announces the schedule.</p>
		</div>
	</section>

	<section class="de-wrap de-hk-sec de-anchor" id="register">
		<div class="de-hk-reg">
			<div class="de-hk-reg__side">
				<p class="de-eyebrow de-eyebrow--amber">REGISTER FREE</p>
				<h2 class="de-hk-reg__h">Join the MBA-CET Hackathon 2027</h2>
				<ul class="de-hk-checks">
					<li>Takes one minute, no fee</li>
					<li>Log in with the same mobile to take your mocks</li>
					<li>Results and updates on WhatsApp</li>
					<li>Registered students go on to every next level</li>
				</ul>
				<p class="de-hk-reg__help">Questions? Call or WhatsApp <a href="tel:+918830165057">8830165057</a> · <a href="tel:+918010908984">8010908984</a></p>
			</div>
			<form class="de-hk-form" method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" data-hk-form data-url="<?php echo esc_url( rest_url( 'deeducare/v1/hackathon' ) ); ?>" data-login="<?php echo esc_url( de_login_url() ); ?>" data-share="<?php echo esc_url( de_hk_url() ); ?>" novalidate>
				<div data-hk-fields>
					<input type="hidden" name="action" value="de_hk_register">
					<input type="hidden" name="hk_college_code" value="<?php echo esc_attr( $from_qr ? $from_qr['code'] : '' ); ?>" data-hk-code>
					<input type="hidden" name="hk_src" value="" data-hk-src>
					<input type="hidden" name="hk_ref" value="" data-hk-ref>
					<?php if ( $hk_error ) : ?><p class="de-alert de-alert--err" role="alert"><?php echo esc_html( $hk_error ); ?></p><?php endif; ?>
					<label class="de-hp" aria-hidden="true">Website <input type="text" name="website" tabindex="-1" autocomplete="off"></label>
					<div class="de-enq__grid">
						<label class="de-field">Full name<input name="hk_name" required autocomplete="name" maxlength="80"></label>
						<label class="de-field">Mobile (WhatsApp)<input name="hk_phone" type="tel" required inputmode="numeric" autocomplete="tel-national" maxlength="17" placeholder="10-digit mobile"></label>
						<label class="de-field de-field--span">Email<input name="hk_email" type="email" required autocomplete="email" maxlength="120"></label>

						<div class="de-field de-field--span de-hk-college" data-hk-college data-colleges="<?php echo esc_attr( wp_json_encode( $colleges ) ); ?>" data-code="<?php echo esc_attr( $from_qr ? $from_qr['code'] : '' ); ?>">
							<span id="de-hk-college-l">College</span>
							<div class="de-hk-locked" data-hk-locked hidden>
								<span><b data-hk-locked-name></b><small data-hk-locked-code></small></span>
								<button type="button" class="de-hk-link" data-hk-change>Not your college?</button>
							</div>
							<div class="de-hk-combo" data-hk-combo>
								<input type="text" role="combobox" aria-labelledby="de-hk-college-l" aria-expanded="false" aria-controls="de-hk-list" aria-autocomplete="list" autocomplete="off" placeholder="<?php echo $colleges ? esc_attr__( 'Search your college', 'deeducare' ) : esc_attr__( 'Type your college name', 'deeducare' ); ?>" data-hk-search name="hk_college_text" maxlength="160">
								<ul class="de-hk-list" id="de-hk-list" role="listbox" hidden data-hk-list></ul>
							</div>
							<label class="de-field" data-hk-other hidden>Your college name<input name="hk_college_other" maxlength="160" placeholder="College name and city"></label>
						</div>

						<label class="de-field">Degree
							<select name="hk_degree" required>
								<option value="">Choose</option>
								<?php foreach ( array( 'BCom', 'BMS', 'BBA', 'BAF', 'BBI', 'BSc', 'BA', 'BE / BTech', 'Other' ) as $d ) : ?><option><?php echo esc_html( $d ); ?></option><?php endforeach; ?>
							</select>
						</label>
						<label class="de-field">Year
							<select name="hk_year" required>
								<option value="">Choose</option>
								<option>Final year (TY)</option><option>Second year</option><option>Passed out</option>
							</select>
						</label>
						<fieldset class="de-field de-hk-fs">
							<legend>Appearing for MAH-MBA-CET 2027?</legend>
							<div class="de-hk-opts"><label><input type="radio" name="hk_cet27" value="Yes" required checked> Yes</label><label><input type="radio" name="hk_cet27" value="Not sure"> Not sure</label></div>
						</fieldset>
						<fieldset class="de-field de-hk-fs">
							<legend>Other exams planned <span class="de-opt">(optional)</span></legend>
							<div class="de-hk-opts">
								<?php foreach ( array( 'CAT', 'CMAT', 'SNAP', 'NMAT', 'XAT' ) as $x ) : ?><label><input type="checkbox" name="hk_exams[]" value="<?php echo esc_attr( $x ); ?>"> <?php echo esc_html( $x ); ?></label><?php endforeach; ?>
							</div>
						</fieldset>
						<label class="de-hk-consent de-field--span"><input type="checkbox" name="hk_consent" required checked> I agree to receive my results and hackathon updates from De Educare on WhatsApp.</label>
					</div>
					<p class="de-alert de-alert--err" role="alert" hidden data-hk-err></p>
					<button class="de-btn de-btn--primary de-btn--lg de-btn--block" type="submit" data-hk-submit>Register free</button>
					<span class="de-note de-note--xs">No fee at any level. We never share your number.</span>
				</div>
				<div class="de-hk-done" data-hk-done hidden role="status" tabindex="-1">
					<div class="de-hk-done__tick" aria-hidden="true">✓</div>
					<h3 class="de-h3">You're registered!</h3>
					<p data-hk-done-msg></p>
					<p data-hk-done-next>Taking you to your DE Educare portal…</p>
					<div class="de-row">
						<a class="de-btn de-btn--primary de-btn--lg" data-hk-login href="<?php echo esc_url( de_login_url() ); ?>">Go to my portal</a>
						<a class="de-btn de-btn--lg de-btn--outline" data-hk-wa href="#" target="_blank" rel="noopener">Invite friends on WhatsApp</a>
					</div>
				</div>
			</form>
		</div>
	</section>

	<section class="de-wrap de-hk-sec">
		<div class="de-hk-colleges">
			<div>
				<p class="de-eyebrow de-eyebrow--blue">FOR COLLEGES & TPOs</p>
				<h2 class="de-h3">Bring the hackathon to your college, free</h2>
				<ul class="de-hk-checks de-hk-checks--ink">
					<li>No cost to the college or the students</li>
					<li>One QR code for your college; students register and test online, so no lab is needed</li>
					<li>A college report after each round: participation, scores and toppers</li>
				</ul>
			</div>
			<div class="de-row">
				<a class="de-btn de-btn--primary de-btn--lg" href="tel:+918830165057">Call 8830165057</a>
				<a class="de-btn de-btn--lg de-btn--outline" href="<?php echo esc_url( $wa ); ?>" target="_blank" rel="noopener">WhatsApp us</a>
			</div>
		</div>
	</section>
</div>
