<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('uploaded_files', fn (Blueprint $table) => $table->string('visual_kind', 20)->nullable());
        Schema::table('sources', fn (Blueprint $table) => $table->text('visual_note')->nullable());
        Schema::table('websites', fn (Blueprint $table) => $table->json('component_styles')->nullable());
    }

    public function down(): void
    {
        Schema::table('sources', fn (Blueprint $table) => $table->dropColumn('visual_note'));
        Schema::table('uploaded_files', fn (Blueprint $table) => $table->dropColumn('visual_kind'));
        Schema::table('websites', fn (Blueprint $table) => $table->dropColumn('component_styles'));
    }
};
