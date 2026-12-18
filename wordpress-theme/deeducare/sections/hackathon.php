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
$wa  = 'https://wa.me/918830165057?text=' . rawurlencode( 'Hi De Educare, I want to know more about the MBA-CET Hackathon 2027.' );

$levels = array(
	array(
		'n'     => 1,
		'name'  => 'College level',
		'when'  => 'Before the 3rd week of January 2027 · date fixed with each college',
		'mocks' => '1 full CET mock',
		'items' => array( 'A college-level mock with a full analysis report', 'Every college round is the entry to the mega and all-India levels' ),
		'prize' => 'College topper: free CET mentorship from De Educare',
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
	array( 'mentor', 'Free CET mentorship', 'For the topper of every college round.' ),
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
		<p class="de-hk-sub">Take your college round, then the mega mock before CET Attempt 1, then two all-India mocks before Attempt 2. Missed your college round? You can still join at Level 2 or 3.</p>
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
				<li><b>Before 3rd week of January</b><span>Level 1: college-level mocks</span></li>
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
			<form class="de-hk-form" data-hk-form data-url="<?php echo esc_url( rest_url( 'deeducare/v1/hackathon' ) ); ?>" data-login="<?php echo esc_url( de_login_url() ); ?>" data-share="<?php echo esc_url( de_hk_url() ); ?>" novalidate>
				<div data-hk-fields>
					<label class="de-hp" aria-hidden="true">Website <input type="text" name="website" tabindex="-1" autocomplete="off"></label>
					<div class="de-enq__grid">
						<label class="de-field">Full name<input name="name" required autocomplete="name" maxlength="80"></label>
						<label class="de-field">Mobile (WhatsApp)<input name="phone" type="tel" required inputmode="numeric" autocomplete="tel-national" maxlength="17" placeholder="10-digit mobile"></label>
						<label class="de-field de-field--span">Email<input name="email" type="email" required autocomplete="email" maxlength="120"></label>

						<div class="de-field de-field--span de-hk-college" data-hk-college data-colleges="<?php echo esc_attr( wp_json_encode( $colleges ) ); ?>" data-code="<?php echo esc_attr( $from_qr ? $from_qr['code'] : '' ); ?>">
							<span id="de-hk-college-l">College</span>
							<div class="de-hk-locked" data-hk-locked hidden>
								<span><b data-hk-locked-name></b><small data-hk-locked-code></small></span>
								<button type="button" class="de-hk-link" data-hk-change>Not your college?</button>
							</div>
							<div class="de-hk-combo" data-hk-combo>
								<input type="text" role="combobox" aria-labelledby="de-hk-college-l" aria-expanded="false" aria-controls="de-hk-list" aria-autocomplete="list" autocomplete="off" placeholder="<?php echo $colleges ? esc_attr__( 'Search your college', 'deeducare' ) : esc_attr__( 'Type your college name', 'deeducare' ); ?>" data-hk-search maxlength="160">
								<ul class="de-hk-list" id="de-hk-list" role="listbox" hidden data-hk-list></ul>
							</div>
							<label class="de-field" data-hk-other hidden>Your college name<input name="college_other" maxlength="160" placeholder="College name and city"></label>
						</div>

						<label class="de-field">Degree
							<select name="degree" required>
								<option value="">Choose</option>
								<?php foreach ( array( 'BCom', 'BMS', 'BBA', 'BAF', 'BBI', 'BSc', 'BA', 'BE / BTech', 'Other' ) as $d ) : ?><option><?php echo esc_html( $d ); ?></option><?php endforeach; ?>
							</select>
						</label>
						<label class="de-field">Year
							<select name="year" required>
								<option value="">Choose</option>
								<option>Final year (TY)</option><option>Second year</option><option>Passed out</option>
							</select>
						</label>
						<fieldset class="de-field de-hk-fs">
							<legend>Appearing for MAH-MBA-CET 2027?</legend>
							<div class="de-hk-opts"><label><input type="radio" name="cet27" value="Yes" required checked> Yes</label><label><input type="radio" name="cet27" value="Not sure"> Not sure</label></div>
						</fieldset>
						<fieldset class="de-field de-hk-fs">
							<legend>Other exams planned <span class="de-opt">(optional)</span></legend>
							<div class="de-hk-opts">
								<?php foreach ( array( 'CAT', 'CMAT', 'SNAP', 'NMAT', 'XAT' ) as $x ) : ?><label><input type="checkbox" name="other_exams" value="<?php echo esc_attr( $x ); ?>"> <?php echo esc_html( $x ); ?></label><?php endforeach; ?>
							</div>
						</fieldset>
						<label class="de-hk-consent de-field--span"><input type="checkbox" name="consent" required checked> I agree to receive my results and hackathon updates from De Educare on WhatsApp.</label>
					</div>
					<p class="de-alert de-alert--err" role="alert" hidden data-hk-err></p>
					<button class="de-btn de-btn--primary de-btn--lg de-btn--block" type="submit" data-hk-submit>Register free</button>
					<span class="de-note de-note--xs">No fee at any level. We never share your number.</span>
				</div>
				<div class="de-hk-done" data-hk-done hidden role="status" tabindex="-1">
					<div class="de-hk-done__tick" aria-hidden="true">✓</div>
					<h3 class="de-h3">You're registered!</h3>
					<p data-hk-done-msg></p>
					<p>Your mocks open on the DE Educare portal. Log in once now with <b>the same mobile number</b> so your account is ready on test day.</p>
					<div class="de-row">
						<a class="de-btn de-btn--primary de-btn--lg" data-hk-login href="<?php echo esc_url( de_login_url() ); ?>">Log in to the portal</a>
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
<script>
(function () {
	var form = document.querySelector('[data-hk-form]');
	if (!form) return;
	var box = form.querySelector('[data-hk-college]');
	var colleges = [];
	try { colleges = JSON.parse(box.getAttribute('data-colleges') || '[]'); } catch (e) {}
	var search = box.querySelector('[data-hk-search]'), list = box.querySelector('[data-hk-list]');
	var combo = box.querySelector('[data-hk-combo]'), locked = box.querySelector('[data-hk-locked]'), other = box.querySelector('[data-hk-other]');
	var params = new URLSearchParams(location.search);
	var chosen = null, viaQr = false, active = -1;
	var OTHER = { code: '', name: 'Others – my college is not listed' };

	function norm(s) { return (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
	function lock(c, qr) {
		chosen = c; viaQr = !!qr;
		locked.querySelector('[data-hk-locked-name]').textContent = c.name;
		locked.querySelector('[data-hk-locked-code]').textContent = (c.city ? c.city + ' · ' : '') + c.code;
		locked.hidden = false; combo.hidden = true; other.hidden = true; close();
	}
	function unlock() { chosen = null; viaQr = false; locked.hidden = true; combo.hidden = false; search.value = ''; search.focus(); }
	function pickOther() {
		chosen = OTHER; other.hidden = false; search.value = OTHER.name; close();
		var i = other.querySelector('input'); if (search.dataset.typed && !i.value) i.value = search.dataset.typed; i.focus();
	}
	function close() { list.hidden = true; search.setAttribute('aria-expanded', 'false'); active = -1; }
	function render() {
		var q = norm(search.value), words = q.split(' ').filter(Boolean);
		var hits = colleges.filter(function (c) { var t = norm(c.name + ' ' + (c.city || '') + ' ' + c.code); return words.every(function (w) { return t.indexOf(w) > -1; }); }).slice(0, 8);
		list.innerHTML = '';
		hits.concat([OTHER]).forEach(function (c, i) {
			var li = document.createElement('li');
			li.setAttribute('role', 'option'); li.id = 'de-hk-o' + i; li.dataset.i = i;
			li.className = c === OTHER ? 'is-other' : '';
			li.innerHTML = '<b></b>' + (c.city ? '<small></small>' : '');
			li.querySelector('b').textContent = c.name; if (c.city) li.querySelector('small').textContent = c.city;
			li.addEventListener('mousedown', function (e) { e.preventDefault(); c === OTHER ? pickOther() : lock(c, false); });
			list.appendChild(li);
		});
		list._items = hits.concat([OTHER]);
		list.hidden = false; search.setAttribute('aria-expanded', 'true');
	}
	if (!colleges.length) { // No partner colleges yet: a plain text box.
		search.addEventListener('input', function () { chosen = OTHER; other.querySelector('input').value = search.value; });
	} else {
		search.addEventListener('focus', render);
		search.addEventListener('input', function () { chosen = null; other.hidden = true; search.dataset.typed = search.value; render(); });
		search.addEventListener('blur', function () { setTimeout(close, 120); });
		search.addEventListener('keydown', function (e) {
			var items = list._items || [];
			if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (list.hidden) render(); active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; }
			else if (e.key === 'Enter' && !list.hidden && active > -1) { e.preventDefault(); var c = items[active]; c === OTHER ? pickOther() : lock(c, false); return; }
			else if (e.key === 'Escape') { close(); return; } else return;
			[].forEach.call(list.children, function (li, i) { li.classList.toggle('is-active', i === active); });
			search.setAttribute('aria-activedescendant', active > -1 ? 'de-hk-o' + active : '');
		});
	}
	box.querySelector('[data-hk-change]').addEventListener('click', unlock);
	var code = box.getAttribute('data-code');
	colleges.forEach(function (c) { if (c.code === code) lock(c, true); });

	// Where the student came from: college QR, a referral link, a coaching class or an online ad.
	function source() {
		var src = (params.get('src') || '').toLowerCase();
		if (['class', 'online', 'referral'].indexOf(src) > -1) return src;
		if (params.get('ref')) return 'referral';
		if (viaQr) return 'qr';
		if (/cpc|paid|ads?|social/.test((params.get('utm_medium') || '').toLowerCase()) || params.get('gclid') || params.get('fbclid')) return 'online';
		return 'website';
	}

	var err = form.querySelector('[data-hk-err]'), btn = form.querySelector('[data-hk-submit]');
	function fail(m, el) { err.textContent = m; err.hidden = false; if (el) el.focus(); }
	form.addEventListener('submit', function (e) {
		e.preventDefault(); err.hidden = true;
		var f = form.elements, phone = (f.phone.value || '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
		if (f.name.value.trim().length < 2) return fail('Please enter your full name.', f.name);
		if (!/^[6-9]\d{9}$/.test(phone)) return fail('Please enter a valid 10-digit mobile number.', f.phone);
		if (!/^\S+@\S+\.\S+$/.test(f.email.value.trim())) return fail('Please enter a valid email address.', f.email);
		var collegeName = chosen && chosen !== OTHER ? chosen.name : (f.college_other.value || '').trim();
		if (!chosen && !colleges.length) collegeName = search.value.trim();
		if (!collegeName || collegeName.length < 3) return fail('Please choose your college, or pick Others and type its name.', chosen === OTHER ? f.college_other : search);
		if (!f.degree.value) return fail('Please choose your degree.', f.degree);
		if (!f.year.value) return fail('Please choose your year.', f.year);
		if (!f.consent.checked) return fail('Please tick the box to get your results and updates on WhatsApp.', f.consent);
		var body = {
			name: f.name.value.trim(), phone: phone, email: f.email.value.trim(),
			college_code: chosen && chosen.code ? chosen.code : '', college_name: collegeName,
			degree: f.degree.value, year: f.year.value, cet27: (form.querySelector('[name=cet27]:checked') || {}).value || 'Yes',
			other_exams: [].map.call(form.querySelectorAll('[name=other_exams]:checked'), function (x) { return x.value; }),
			consent: true, source: source(), ref: (params.get('ref') || '').slice(0, 80), website: f.website.value
		};
		btn.disabled = true; btn.textContent = 'Registering…';
		fetch(form.getAttribute('data-url'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
			.then(function (r) { return r.json(); })
			.then(function (r) {
				if (!r || !r.ok) throw new Error((r && r.error) || 'Please try again.');
				form.querySelector('[data-hk-fields]').hidden = true;
				var done = form.querySelector('[data-hk-done]'); done.hidden = false;
				done.querySelector('[data-hk-done-msg]').textContent = (r.again ? 'Your details are updated. ' : '') + 'See you at the hackathon, ' + body.name.split(' ')[0] + (r.college ? ' from ' + r.college : '') + '. We will send your round date and login reminders on WhatsApp.';
				var share = form.getAttribute('data-share') + '?ref=' + encodeURIComponent(body.name.split(' ')[0] + ' ' + phone.slice(-4)) + (chosen && chosen.code ? '&college=' + chosen.code : '');
				done.querySelector('[data-hk-wa]').href = 'https://wa.me/?text=' + encodeURIComponent('I just registered for the free De Educare MBA-CET Hackathon 2027: 4 full CET mocks, mentorship, a free test series and scholarships. Register here: ' + share);
				done.focus();
				if (window.fbq) fbq('track', 'CompleteRegistration', { content_name: 'MBA-CET Hackathon 2027' });
				if (window.gtag) gtag('event', 'sign_up', { method: 'hackathon' });
			})
			.catch(function (x) { fail(x.message || 'Please try again.'); })
			.then(function () { btn.disabled = false; btn.textContent = 'Register free'; });
	});
})();
</script>
