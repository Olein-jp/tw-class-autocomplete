<?php
/**
 * Plugin Name: Tailwind Class Autocomplete (Advanced Panel)
 * Description: Adds a Tailwind autocomplete field in Advanced settings and syncs selections into className.
 * Version: 0.1.0
 */

defined( 'ABSPATH' ) || exit;

add_action( 'enqueue_block_editor_assets', function () {
	$dir = __DIR__;

	$asset_path = $dir . '/build/editor.asset.php';
	if ( ! file_exists( $asset_path ) ) {
		// ビルド前は何もしない
		return;
	}
	$asset = include $asset_path;

	// 1) Tailwind class辞書（先に読み込む）
	$dict_handle = 'tw-class-autocomplete-dict';
	wp_enqueue_script(
		$dict_handle,
		plugins_url( 'build/tailwind-classes.js', __FILE__ ),
		array(),
		$asset['version'],
		true
	);

	// 2) エディタ拡張本体
	wp_enqueue_script(
		'tw-class-autocomplete-editor',
		plugins_url( 'build/editor.js', __FILE__ ),
		array_merge( $asset['dependencies'], array( $dict_handle ) ),
		$asset['version'],
		true
	);
} );
