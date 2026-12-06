<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('businesses', function (Blueprint $table) {
            $table->id(); $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name'); $table->string('city')->nullable(); $table->string('category')->default('bakery');
            $table->timestamps();
        });
        Schema::create('sources', function (Blueprint $table) {
            $table->id(); $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->string('type'); $table->string('title'); $table->text('url')->nullable();
            $table->string('status')->default('pending'); $table->longText('extracted_text')->nullable();
            $table->text('error')->nullable(); $table->timestamp('retrieved_at')->nullable(); $table->timestamps();
        });
        Schema::create('uploaded_files', function (Blueprint $table) {
            $table->id(); $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->foreignId('source_id')->constrained()->cascadeOnDelete();
            $table->string('file_path'); $table->string('original_name'); $table->string('mime');
            $table->longText('extracted_text')->nullable(); $table->timestamps();
        });
        Schema::create('business_facts', function (Blueprint $table) {
            $table->id(); $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->foreignId('source_id')->nullable()->constrained()->nullOnDelete();
            $table->string('fact_key'); $table->text('value'); $table->text('evidence')->nullable();
            $table->string('status')->default('pending'); $table->timestamp('confirmed_at')->nullable();
            $table->timestamps(); $table->index(['business_id', 'fact_key', 'status']);
        });
        Schema::create('websites', function (Blueprint $table) {
            $table->id(); $table->foreignId('business_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('slug')->unique(); $table->string('theme')->default('bakery');
            $table->string('accent')->default('#6947eb'); $table->string('status')->default('draft');
            $table->unsignedBigInteger('published_version_id')->nullable();
            $table->unsignedInteger('revision')->default(1); $table->unsignedInteger('reviewed_revision')->nullable();
            $table->string('generation_status')->default('idle'); $table->text('generation_error')->nullable(); $table->timestamps();
        });
        Schema::create('website_sections', function (Blueprint $table) {
            $table->id(); $table->foreignId('website_id')->constrained()->cascadeOnDelete();
            $table->string('section_type'); $table->json('content_json'); $table->unsignedInteger('sort_order');
            $table->boolean('visible')->default(true); $table->timestamps(); $table->unique(['website_id', 'section_type']);
        });
        Schema::create('website_versions', function (Blueprint $table) {
            $table->id(); $table->foreignId('website_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('version_number'); $table->json('snapshot_json');
            $table->timestamp('published_at'); $table->timestamps(); $table->unique(['website_id', 'version_number']);
        });
    }
    public function down(): void
    {
        foreach (['website_versions', 'website_sections', 'websites', 'business_facts', 'uploaded_files', 'sources', 'businesses'] as $table) Schema::dropIfExists($table);
    }
};
