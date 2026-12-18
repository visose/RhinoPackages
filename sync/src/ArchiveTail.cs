namespace RhinoPackages.Sync;

// ZIP directory offsets refer to the whole file, even when we only have its last bytes.
internal class ArchiveTail(byte[] tail, long start) : MemoryStream(tail, writable: false)
{
    // For a server that ignores Range, overwrite old bytes as we read. The ZIP directory
    // may straddle the end of the buffer, so put the last window back in file order.
    public static async Task<ArchiveTail> ReadSuffix(Stream input, int capacity, long limit, CancellationToken cancel)
    {
        byte[] bytes = new byte[capacity];
        long total = 0;
        int offset;
        while (true)
        {
            offset = (int)(total % capacity);
            int count = (int)Math.Min(capacity - offset, limit - total + 1);
            int read = await input.ReadAsync(bytes.AsMemory(offset, count), cancel);
            if (read == 0)
            {
                break;
            }
            total += read;
            if (total > limit)
            {
                throw new ArchiveLimitException("The archive is larger than the download limit.");
            }
        }

        if (total < capacity)
        {
            return new(bytes[..offset], 0);
        }
        byte[] tail = offset == 0 ? bytes : [.. bytes.AsSpan(offset), .. bytes.AsSpan(0, offset)];
        return new(tail, total - capacity);
    }

    public override long Length => start + base.Length;

    public override long Position
    {
        get => start + base.Position;
        set => Seek(value, SeekOrigin.Begin);
    }

    public override long Seek(long offset, SeekOrigin origin)
    {
        long position = origin switch
        {
            SeekOrigin.Begin => offset,
            SeekOrigin.Current => Position + offset,
            SeekOrigin.End => Length + offset,
            _ => throw new ArgumentOutOfRangeException(nameof(origin))
        };
        if (position < start || position > Length)
        {
            throw new InvalidDataException("ZIP directory outside the requested range.");
        }

        base.Position = position - start;
        return position;
    }
}
