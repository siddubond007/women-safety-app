import 'dart:async';
import 'dart:convert';
import 'dart:js_interop';
import 'dart:typed_data';

import 'package:web/web.dart' as web;

class Platform {
  static const Map<String, String> environment = <String, String>{};
  static const bool isAndroid = false;
  static const bool isIOS = false;
  static const bool isWindows = false;
  static const bool isMacOS = false;
  static const bool isLinux = false;
}

class OSError {
  final String message;
  final int? errorCode;

  const OSError([this.message = '', this.errorCode]);
}

class SocketException implements Exception {
  final String message;
  final OSError? osError;

  const SocketException(this.message, {this.osError});

  @override
  String toString() => 'SocketException: $message';
}

class HttpException implements Exception {
  final String message;

  const HttpException(this.message);

  @override
  String toString() => 'HttpException: $message';
}

class ContentType {
  final String primaryType;
  final String subType;
  final Map<String, String?> parameters;

  const ContentType(
    this.primaryType,
    this.subType, {
    this.parameters = const <String, String?>{},
  });

  static const ContentType json = ContentType(
    'application',
    'json',
    parameters: <String, String?>{'charset': 'utf-8'},
  );

  String get mimeType => '$primaryType/$subType';

  @override
  String toString() {
    if (parameters.isEmpty) return mimeType;
    final suffix = parameters.entries
        .where((e) => e.value != null)
        .map((e) => '${e.key}=${e.value}')
        .join('; ');
    return suffix.isEmpty ? mimeType : '$mimeType; $suffix';
  }

  static ContentType? parse(String? raw) {
    if (raw == null || raw.trim().isEmpty) return null;
    final semi = raw.split(';');
    final parts = semi.first.trim().split('/');
    if (parts.length < 2) return null;
    return ContentType(parts[0].trim(), parts[1].trim());
  }
}

class HttpHeaders {
  static const String authorizationHeader = 'authorization';
  static const String acceptHeader = 'accept';
  static const String contentTypeHeader = 'content-type';

  final Map<String, String> _values = <String, String>{};
  ContentType? _contentType;

  ContentType? get contentType =>
      _contentType ?? ContentType.parse(_values[contentTypeHeader]);

  set contentType(ContentType? value) {
    _contentType = value;
    if (value != null) {
      _values[contentTypeHeader] = value.toString();
    } else {
      _values.remove(contentTypeHeader);
    }
  }

  void set(String name, Object value) {
    final key = name.toLowerCase();
    _values[key] = value.toString();
    if (key == contentTypeHeader) {
      _contentType = ContentType.parse(value.toString());
    }
  }

  String? value(String name) => _values[name.toLowerCase()];

  Map<String, String> toMap() => Map<String, String>.unmodifiable(_values);
}

class HttpClientResponse extends StreamView<List<int>> {
  final int statusCode;
  final int contentLength;
  final HttpHeaders headers;

  HttpClientResponse._({
    required Stream<List<int>> stream,
    required this.statusCode,
    required this.contentLength,
    required this.headers,
  }) : super(stream);
}

class HttpClientRequest {
  final String method;
  final Uri uri;
  final HttpHeaders headers = HttpHeaders();
  final BytesBuilder _body = BytesBuilder(copy: false);

  HttpClientRequest._(this.method, this.uri);

  void write(Object? obj) {
    if (obj == null) return;
    _body.add(utf8.encode(obj.toString()));
  }

  void add(List<int> bytes) {
    _body.add(bytes);
  }

  Future<HttpClientResponse> close() async {
    try {
      final reqHeaders = web.Headers();
      headers.toMap().forEach((k, v) {
        // Browser Fetch forbids setting User-Agent manually; skip forbidden header safely.
        if (k != 'user-agent') {
          try {
            reqHeaders.set(k, v);
          } catch (_) {}
        }
      });

      final bodyBytes = _body.takeBytes();
      final init = web.RequestInit(
        method: method.toUpperCase(),
        headers: reqHeaders,
      );
      if (bodyBytes.isNotEmpty &&
          method.toUpperCase() != 'GET' &&
          method.toUpperCase() != 'HEAD') {
        init.body = bodyBytes.toJS;
      }

      final resp = await web.window.fetch(uri.toString().toJS, init).toDart;
      final arrayBuf = await resp.arrayBuffer().toDart;
      final outBytes = arrayBuf.toDart.asUint8List();

      final respHeaders = HttpHeaders();
      for (final name in <String>[
        'content-type',
        'x-request-id',
        'x-correlation-id',
        'x-sakhi-track-sha256',
      ]) {
        final v = resp.headers.get(name);
        if (v != null && v.isNotEmpty) {
          respHeaders.set(name, v);
        }
      }

      return HttpClientResponse._(
        stream: Stream<List<int>>.value(outBytes),
        statusCode: resp.status,
        contentLength: outBytes.length,
        headers: respHeaders,
      );
    } catch (e) {
      throw SocketException(e.toString());
    }
  }
}

class HttpClient {
  Duration? connectionTimeout;
  Duration? idleTimeout;

  Future<HttpClientRequest> openUrl(String method, Uri url) async {
    return HttpClientRequest._(method, url);
  }

  Future<HttpClientRequest> getUrl(Uri url) => openUrl('GET', url);

  Future<HttpClientRequest> postUrl(Uri url) => openUrl('POST', url);

  void close({bool force = false}) {}
}

final Map<String, Uint8List> _inMemoryFiles = <String, Uint8List>{};
final Set<String> _inMemoryDirs = <String>{'/tmp'};

class Directory {
  final String path;

  const Directory(this.path);

  static const Directory systemTemp = Directory('/tmp');

  bool existsSync() => _inMemoryDirs.contains(path);

  void createSync({bool recursive = false}) {
    _inMemoryDirs.add(path);
  }
}

class File {
  final String path;

  const File(this.path);

  bool existsSync() => _inMemoryFiles.containsKey(path);

  int lengthSync() => _inMemoryFiles[path]?.length ?? 0;

  Future<Uint8List> readAsBytes() async {
    final data = _inMemoryFiles[path];
    if (data == null) throw HttpException('File not found: $path');
    return Uint8List.fromList(data);
  }

  Future<File> writeAsBytes(List<int> bytes, {bool flush = false}) async {
    _inMemoryFiles[path] = Uint8List.fromList(bytes);
    return this;
  }

  Future<void> delete() async {
    _inMemoryFiles.remove(path);
  }

  Future<File> rename(String newPath) async {
    final existing = _inMemoryFiles.remove(path);
    if (existing != null) {
      _inMemoryFiles[newPath] = existing;
    }
    return File(newPath);
  }
}
