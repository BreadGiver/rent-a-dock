export function Disclaimer({ className = "text-muted" }: { className?: string }) {
  return (
    <p className={`text-xs leading-relaxed ${className}`}>
      Fine print. Owners are responsible for carrying their own insurance and for the proper maintenance of their docks. Rent-A-Dock is not liable for damages or injuries relating to watercraft damage, dock damage, or bodily harm resulting from improper maintenance. Renters and hosts are each responsible for doing due diligence on one another, for having proper insurance and the licensing required to operate watercraft, and for obeying local and federal laws and regulations.
    </p>
  );
}
